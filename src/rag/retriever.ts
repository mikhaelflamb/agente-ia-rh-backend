import type { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import type { Document } from '@langchain/core/documents';
import type { Embeddings } from '@langchain/core/embeddings';
import { itens as todosItens } from '../data/loader.js';
import { itensParaPerfil } from '../domain/audience-filter.js';
import type { ItemBase, Perfil } from '../domain/types.js';
import { env } from '../env.js';
import { dentroDaMargem, ranquear } from '../pipeline/search.js';
import { criarEmbeddings } from './embeddings.js';
import { criarIndice, type MetadataItem } from './search-index.js';

export type NomeBuscador = 'tfidf' | 'embeddings' | 'hibrido';

export interface ResultadoBusca {
  item: ItemBase;
  score: number;
  /** Só no híbrido: o item pode sair como resposta aprovada (camada 6) */
  aprovado?: boolean;
  /** Só no híbrido: o item vai para o Claude (camada 7) */
  relevante?: boolean;
}

/** Similaridade mínima de cada uso, na escala do próprio buscador */
export interface Limiares {
  /** Camada 6 devolve a resposta aprovada */
  aprovada: number;
  /** Camada 7 tenta gerar; abaixo disso, camada 8 */
  gerada: number;
}

// A esteira depende só desta interface: os dois buscadores são trocáveis por RETRIEVER
export interface Buscador {
  readonly nome: NomeBuscador;
  readonly limiares: Limiares;
  /** Itens liberados para o perfil, do mais para o menos parecido; o filtro de perfil vem antes da busca */
  buscar(pergunta: string, perfil: Perfil, k: number): Promise<ResultadoBusca[]>;
}

/** Busca lexical (TF-IDF com cosseno, ver pipeline/search.ts) */
export class BuscadorTfidf implements Buscador {
  readonly nome = 'tfidf';

  constructor(
    readonly limiares: Limiares = { aprovada: env.LIMIAR_APROVADA, gerada: env.LIMIAR_GERADA },
    private readonly itens: ItemBase[] = todosItens,
  ) {}

  async buscar(pergunta: string, perfil: Perfil, k: number): Promise<ResultadoBusca[]> {
    return ranquear(pergunta, itensParaPerfil(perfil, this.itens))
      .slice(0, k)
      .map(({ item, similaridade }) => ({ item, score: similaridade }));
  }
}

/** Busca semântica por embeddings num MemoryVectorStore do LangChain */
export class BuscadorEmbeddings implements Buscador {
  readonly nome = 'embeddings';
  private readonly porId: Map<string, ItemBase>;

  constructor(
    private readonly store: MemoryVectorStore,
    private readonly embeddings: Embeddings,
    readonly limiares: Limiares = { aprovada: env.LIMIAR_APROVADA_EMB, gerada: env.LIMIAR_GERADA_EMB },
    private readonly itens: ItemBase[] = todosItens,
  ) {
    this.porId = new Map(itens.map((item) => [item.id, item]));
  }

  async buscar(pergunta: string, perfil: Perfil, k: number): Promise<ResultadoBusca[]> {
    // O filtro de perfil roda dentro do store, antes do cálculo de similaridade
    const liberados = new Set(itensParaPerfil(perfil, this.itens).map((item) => item.id));
    if (liberados.size === 0) return [];
    const filtro = (documento: Document) => liberados.has((documento.metadata as MetadataItem).itemId);

    const vetor = await this.embeddings.embedQuery(pergunta);
    // Cada item tem vários documentos: busca todos os liberados e agrupa pelo melhor de cada item
    const achados = await this.store.similaritySearchVectorWithScore(vetor, this.store.memoryVectors.length, filtro);

    const melhorPorItem = new Map<string, number>();
    for (const [documento, score] of achados) {
      const { itemId } = documento.metadata as MetadataItem;
      melhorPorItem.set(itemId, Math.max(score, melhorPorItem.get(itemId) ?? -Infinity));
    }
    return [...melhorPorItem]
      .flatMap(([itemId, score]) => {
        const item = this.porId.get(itemId);
        return item ? [{ item, score }] : [];
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }
}

/** Constante do Reciprocal Rank Fusion: amortece a diferença entre o 1º e os seguintes */
export const RRF_K = 60;
/**
 * Para a camada 6, o 1º do TF-IDF precisa estar entre estes primeiros dos embeddings. Com 3, a avaliação teve
 * 4 respostas prontas com o item errado; com 1 (o mesmo 1º lugar nos dois), a camada 6 fica conservadora.
 */
const CONCORDANCIA_EMBEDDINGS = 1;

/**
 * TF-IDF + embeddings por Reciprocal Rank Fusion. Cada buscador já aplica o filtro de perfil antes de buscar.
 * - camada 6: só quando o TF-IDF passa do limiar de aprovada e o 1º dele é também o 1º dos embeddings;
 * - camada 7: os 3 primeiros da fusão e os seguintes a até MARGEM_TRECHOS do 1º, até MAX_TRECHOS;
 * - camada 8 sem Claude: só quando os dois ficam abaixo dos próprios limiares de geração.
 * O score é o RRF normalizado: 1 para o 1º lugar nos dois rankings.
 */
export class BuscadorHibrido implements Buscador {
  readonly nome = 'hibrido';

  constructor(
    private readonly tfidf: Buscador,
    private readonly embeddings: Buscador,
    // Os limiares de cada lado continuam valendo nas decisões; estes são só para quem lê o score
    readonly limiares: Limiares = { aprovada: 1, gerada: 0 },
  ) {}

  async buscar(pergunta: string, perfil: Perfil, k: number): Promise<ResultadoBusca[]> {
    const [lexical, semantica] = await Promise.all([
      this.tfidf.buscar(pergunta, perfil, Number.MAX_SAFE_INTEGER),
      this.embeddings.buscar(pergunta, perfil, Number.MAX_SAFE_INTEGER),
    ]);
    if (lexical.length === 0 && semantica.length === 0) return [];

    const fusao = new Map<string, { item: ItemBase; rrf: number }>();
    for (const ranking of [lexical, semantica]) {
      ranking.forEach(({ item }, posicao) => {
        const atual = fusao.get(item.id) ?? { item, rrf: 0 };
        atual.rrf += 1 / (RRF_K + posicao + 1);
        fusao.set(item.id, atual);
      });
    }
    const maximo = 2 / (RRF_K + 1);
    const ordenados = [...fusao.values()].sort((a, b) => b.rrf - a.rrf);

    const [primeiroLexical] = lexical;
    const concordam =
      primeiroLexical !== undefined &&
      primeiroLexical.score >= this.tfidf.limiares.aprovada &&
      semantica.slice(0, CONCORDANCIA_EMBEDDINGS).some(({ item }) => item.id === primeiroLexical.item.id);
    // Com as duas buscas de acordo, o 1º do TF-IDF vai na frente para a camada 6
    if (concordam) {
      const indice = ordenados.findIndex(({ item }) => item.id === primeiroLexical.item.id);
      ordenados.unshift(...ordenados.splice(indice, 1));
    }

    const temTema =
      (lexical[0]?.score ?? 0) >= this.tfidf.limiares.gerada || (semantica[0]?.score ?? 0) >= this.embeddings.limiares.gerada;

    // A margem conta a partir do maior score (com a concordância, o 1º da lista pode não ser o maior)
    const primeiro = Math.max(...ordenados.map(({ rrf }) => rrf)) / maximo;
    return ordenados.slice(0, k).map(({ item, rrf }, posicao) => ({
      item,
      score: rrf / maximo,
      aprovado: concordam && posicao === 0,
      relevante: temTema && dentroDaMargem(posicao, rrf / maximo, primeiro),
    }));
  }
}

export interface Registro {
  info(mensagem: string): void;
}

async function criarBuscadorEmbeddings(registro: Registro): Promise<BuscadorEmbeddings> {
  const embeddings = criarEmbeddings();
  const indice = await criarIndice(todosItens, embeddings);
  registro.info(
    `[busca] Índice de embeddings (${env.EMBEDDINGS_MODELO}): ${indice.documentos} documentos de ${todosItens.length} itens em ${indice.duracaoMs} ms`,
  );
  return new BuscadorEmbeddings(indice.store, embeddings);
}

/** Cria o buscador configurado em RETRIEVER; com embeddings (ou híbrido), indexa a base e registra o tempo */
export async function criarBuscador(
  nome: NomeBuscador = env.RETRIEVER,
  registro: Registro = { info: (mensagem) => console.log(mensagem) },
): Promise<Buscador> {
  if (nome === 'tfidf') return new BuscadorTfidf();
  const embeddings = await criarBuscadorEmbeddings(registro);
  return nome === 'embeddings' ? embeddings : new BuscadorHibrido(new BuscadorTfidf(), embeddings);
}
