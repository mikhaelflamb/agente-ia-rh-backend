import { resolve } from 'node:path';
import { env as transformers } from '@huggingface/transformers';
import { HuggingFaceTransformersEmbeddings } from '@langchain/community/embeddings/huggingface_transformers';
import { Embeddings } from '@langchain/core/embeddings';
import { env } from '../env.js';

// Embeddings locais (Transformers.js). O modelo é baixado na primeira execução e fica em .cache/.
transformers.cacheDir = resolve(process.cwd(), '.cache');

/**
 * Formato da família e5: perguntas com "query: " e documentos com "passage: ".
 * Sem os prefixos, a similaridade cai e a ordem dos resultados piora.
 */
export class EmbeddingsE5 extends Embeddings {
  constructor(private readonly base: Embeddings) {
    super({});
  }

  embedQuery(texto: string): Promise<number[]> {
    return this.base.embedQuery(`query: ${texto}`);
  }

  embedDocuments(textos: string[]): Promise<number[][]> {
    return this.base.embedDocuments(textos.map((texto) => `passage: ${texto}`));
  }
}

export function criarEmbeddings(modelo = env.EMBEDDINGS_MODELO): Embeddings {
  // O pipeline do LangChain já usa pooling "mean" com vetores normalizados, como o e5 pede
  return new EmbeddingsE5(new HuggingFaceTransformersEmbeddings({ model: modelo }));
}
