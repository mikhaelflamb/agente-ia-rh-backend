import { itens as todosItens } from '../data/loader.js';
import type { ItemBase } from '../domain/types.js';
import { env } from '../env.js';
import type { Thresholds } from '../rag/retriever.js';
import { tokenizar } from './normalize.js';

// Busca lexical por TF-IDF com cosseno. Cada frase (pergunta principal e variações) é um documento,
// e a nota do item é a da sua frase mais parecida com a pergunta.
// Em produção, isto seria feito com embeddings semânticos, que entendem sinônimos e paráfrases.

export interface ItemRelevante {
  item: ItemBase;
  similaridade: number;
  /** Decisão do buscador híbrido para a camada 6; sem ela, vale a similaridade contra o limiar */
  aprovado?: boolean;
  /** Decisão do buscador híbrido para a camada 7; sem ela, vale a similaridade contra o limiar */
  relevante?: boolean;
}

/** O item pode sair como resposta aprovada (camada 6) */
export function passaAprovada(resultado: ItemRelevante | undefined, limiares: Thresholds): boolean {
  if (!resultado) return false;
  return resultado.aprovado ?? resultado.similaridade >= limiares.approved;
}

/** O item é relevante o bastante para a camada 7 (abaixo disso, camada 8 sem chamar o Claude) */
export function passaGerada(resultado: ItemRelevante | undefined, limiares: Thresholds): boolean {
  if (!resultado) return false;
  return resultado.relevante ?? resultado.similaridade >= limiares.generated;
}

/** Trechos que sempre vão para o Claude (quando relevantes), antes do corte pela margem */
export const MIN_TRECHOS = 3;

/**
 * Corte dos trechos da camada 7: os 3 primeiros e, depois deles, os que ficam a até MARGEM_TRECHOS do 1º lugar,
 * até MAX_TRECHOS. Substitui o corte fixo nos 3 primeiros, que deixava de fora itens quase empatados.
 */
export function dentroDaMargem(posicao: number, score: number, primeiro: number): boolean {
  if (posicao < MIN_TRECHOS) return true;
  // Tolerância para o arredondamento (0,992 - 0,05 = 0,942 precisa entrar)
  return posicao < env.MAX_TRECHOS && score >= primeiro - env.MARGEM_TRECHOS - 1e-9;
}

type Vetor = Map<string, number>;

function frasesDo(item: ItemBase): string[] {
  return [item.perguntaPrincipal, ...item.variacoes];
}

// Vocabulário e IDF calculados uma vez, na carga
const documentos = todosItens.flatMap((item) => frasesDo(item).map((frase) => tokenizar(frase)));
const totalDocumentos = documentos.length;

const frequenciaDocumentos = new Map<string, number>();
for (const tokens of documentos) {
  for (const token of new Set(tokens)) {
    frequenciaDocumentos.set(token, (frequenciaDocumentos.get(token) ?? 0) + 1);
  }
}

// Termo fora do vocabulário recebe o IDF máximo: conta na norma da pergunta e reduz a similaridade
function idf(token: string): number {
  const df = frequenciaDocumentos.get(token) ?? 0;
  return Math.log((totalDocumentos + 1) / (df + 1)) + 1;
}

function vetorizar(tokens: string[]): Vetor {
  const vetor: Vetor = new Map();
  for (const token of tokens) vetor.set(token, (vetor.get(token) ?? 0) + 1);
  for (const [token, tf] of vetor) vetor.set(token, tf * idf(token));
  return vetor;
}

function norma(vetor: Vetor): number {
  let soma = 0;
  for (const peso of vetor.values()) soma += peso * peso;
  return Math.sqrt(soma);
}

function cosseno(a: Vetor, b: Vetor): number {
  const normas = norma(a) * norma(b);
  if (normas === 0) return 0;
  let produto = 0;
  for (const [token, peso] of a) produto += peso * (b.get(token) ?? 0);
  return produto / normas;
}

const vetoresPorItem = new Map<string, Vetor[]>(
  todosItens.map((item) => [item.id, frasesDo(item).map((frase) => vetorizar(tokenizar(frase)))]),
);

/** Itens ordenados do mais para o menos parecido com a pergunta */
export function ranquear(pergunta: string, itens: ItemBase[]): ItemRelevante[] {
  const consulta = vetorizar(tokenizar(pergunta));
  return itens
    .map((item) => {
      const vetores = vetoresPorItem.get(item.id) ?? frasesDo(item).map((f) => vetorizar(tokenizar(f)));
      const similaridade = Math.max(0, ...vetores.map((vetor) => cosseno(consulta, vetor)));
      return { item, similaridade };
    })
    .sort((a, b) => b.similaridade - a.similaridade);
}
