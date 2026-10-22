import { MemoryVectorStore } from '@langchain/classic/vectorstores/memory';
import { Document } from '@langchain/core/documents';
import type { Embeddings } from '@langchain/core/embeddings';
import type { ItemBase, Publico } from '../dominio/tipos.js';

// Índice vetorial em memória: cada item do base.json vira um Document para a pergunta principal,
// um por variação e um para a resposta aprovada, todos com o id do item na metadata.

export interface MetadataItem {
  itemId: string;
  tema: string;
  publico: Publico;
  origem: 'pergunta' | 'variacao' | 'resposta';
}

export function documentosDo(item: ItemBase): Document<MetadataItem>[] {
  const metadata = (origem: MetadataItem['origem']): MetadataItem => ({
    itemId: item.id,
    tema: item.tema,
    publico: item.publico,
    origem,
  });
  return [
    new Document({ pageContent: item.perguntaPrincipal, metadata: metadata('pergunta') }),
    ...item.variacoes.map((variacao) => new Document({ pageContent: variacao, metadata: metadata('variacao') })),
    new Document({ pageContent: item.respostaAprovada, metadata: metadata('resposta') }),
  ];
}

export interface Indice {
  store: MemoryVectorStore;
  documentos: number;
  duracaoMs: number;
}

export async function criarIndice(itens: ItemBase[], embeddings: Embeddings): Promise<Indice> {
  const inicio = performance.now();
  const documentos = itens.flatMap(documentosDo);
  const store = await MemoryVectorStore.fromDocuments(documentos, embeddings);
  return { store, documentos: documentos.length, duracaoMs: Math.round(performance.now() - inicio) };
}
