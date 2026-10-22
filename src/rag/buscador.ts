import type { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import type { Document } from '@langchain/core/documents';
import type { Embeddings } from '@langchain/core/embeddings';
import { itens as todosItens } from '../data/carregar.js';
import { itensParaPerfil } from '../dominio/filtro.js';
import type { ItemBase, Perfil } from '../dominio/tipos.js';
import { env } from '../env.js';
import { ranquear } from '../esteira/busca.js';
import { criarEmbeddings } from './embeddings.js';
import { criarIndice, type MetadataItem } from './indice.js';

export type NomeBuscador = 'tfidf' | 'embeddings';

export interface ResultadoBusca {
  item: ItemBase;
  score: number;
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

/** Busca lexical (TF-IDF com cosseno, ver esteira/busca.ts) */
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

export interface Registro {
  info(mensagem: string): void;
}

/** Cria o buscador configurado em RETRIEVER; com embeddings, indexa a base e registra o tempo */
export async function criarBuscador(
  nome: NomeBuscador = env.RETRIEVER,
  registro: Registro = { info: (mensagem) => console.log(mensagem) },
): Promise<Buscador> {
  if (nome === 'tfidf') return new BuscadorTfidf();
  const embeddings = criarEmbeddings();
  const indice = await criarIndice(todosItens, embeddings);
  registro.info(
    `[busca] Índice de embeddings (${env.EMBEDDINGS_MODELO}): ${indice.documentos} documentos de ${todosItens.length} itens em ${indice.duracaoMs} ms`,
  );
  return new BuscadorEmbeddings(indice.store, embeddings);
}
