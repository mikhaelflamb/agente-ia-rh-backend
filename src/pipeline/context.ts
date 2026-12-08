import type { ItemBase, Perfil } from '../domain/types.js';
import type { Thresholds } from '../rag/retriever.js';
import type { ConversationMemory } from '../rag/memory.js';
import type { ItemRelevante } from './search.js';
import type { ChamadaLlm, GeradorResposta, InfoLlm } from './generator.js';
import type { Sessao } from './sessions.js';

// Tipos compartilhados por todas as camadas da esteira

export interface Contexto {
  perfil: Perfil;
  sessao: Sessao;
  /** Mensagem como o colaborador escreveu */
  mensagem: string;
  /** Mensagem normalizada (minúsculas, sem acentos e sem pontuação) */
  texto: string;
  /** A resposta vai no mesmo balão da confirmação, que já chama a pessoa pelo nome */
  semNome: boolean;
  /** Mensagens do perfil no último minuto, contando esta (em qualquer sessão) */
  mensagensNoMinuto: number;
  gerador: GeradorResposta;
  /** Itens ordenados por similaridade com a mensagem (calculado uma vez, quando pedido) */
  ranking: () => Promise<ItemRelevante[]>;
  /** Limiares de similaridade do buscador em uso (a escala muda entre TF-IDF e embeddings) */
  limiares: Thresholds;
  /** A busca só achou itens juntando a pergunta anterior do colaborador à atual */
  rankingComContexto: boolean;
  /** Item achado pela camada 6 numa pergunta sobre o caso da pessoa, para a camada 7 aplicar */
  principal?: ItemBase;
  /** Memória da conversa (só trocas de conteúdo), usada na reescrita e na camada 7 */
  memoria: ConversationMemory;
  /** Pergunta usada na busca quando a mensagem é continuação (reescrita pelo Claude ou concatenada) */
  perguntaReescrita?: string;
  /** Preenchido pela camada 7 quando o gerador é chamado */
  llm?: InfoLlm;
  custoLlmUsd: number;
  /** Chamadas ao Claude feitas nesta rodada (reescrita e resposta) */
  chamadas: ChamadaLlm[];
}

export interface Resultado {
  respostas: string[];
  transbordo?: boolean;
  /** Gerou um alerta ao RH (conduta ou burla) */
  alerta?: boolean;
  confianca?: number;
  itensUsados?: ItemBase[];
  tema?: string;
  /** Pergunta a ser passada de novo pela esteira logo após esta resposta */
  reprocessar?: string;
  /** Outras dúvidas guardadas antes da confirmação, lembradas depois da resposta da mais recente */
  outrasPendentes?: string[];
}

export type Camada = (contexto: Contexto) => Promise<Resultado | null>;
