import { InMemoryChatMessageHistory } from '@langchain/core/chat_history';
import { AIMessage, HumanMessage, type BaseMessage } from '@langchain/core/messages';
import { TEMAS_SEM_LACUNA } from '../pipeline/conversation.js';
import type { Resultado } from '../pipeline/context.js';
import type { RespostaAuxiliar } from '../pipeline/generator.js';
import { pareceConteudo } from '../pipeline/normalize.js';
import type { Troca } from '../pipeline/sessions.js';

// Memória da conversa da camada 7: um InMemoryChatMessageHistory do LangChain por sessão.
// Guarda só trocas de conteúdo (camadas 6 a 8): nunca identificação (data e dígitos do CPF), comandos,
// alertas, mensagens do atendente, condução, fora de escopo ou dado pessoal.

/** Trocas mantidas na íntegra; as mais antigas viram resumo (com chave) ou são descartadas */
export const TURN_WINDOW = 6;

export type Summarizer = (turns: Troca[], previousSummary?: string) => Promise<RespostaAuxiliar | null>;

function toTurns(messages: BaseMessage[]): Troca[] {
  const turns: Troca[] = [];
  for (let i = 0; i + 1 < messages.length; i += 2) {
    turns.push({ pergunta: String(messages[i].content), respostas: [String(messages[i + 1].content)] });
  }
  return turns;
}

export class ConversationMemory {
  readonly history = new InMemoryChatMessageHistory();
  /** Resumo das trocas que saíram da janela */
  summary?: string;

  async turns(): Promise<Troca[]> {
    return toTurns(await this.history.getMessages());
  }

  /** Guarda a troca; acima da janela, resume as antigas (se houver resumidor) ou as descarta. Devolve o custo. */
  async add(turn: Troca, summarize?: Summarizer): Promise<number> {
    await this.history.addMessages([new HumanMessage(turn.pergunta), new AIMessage(turn.respostas.join(' '))]);
    const messages = await this.history.getMessages();
    const excess = messages.length / 2 - TURN_WINDOW;
    if (excess <= 0) return 0;

    const older = toTurns(messages.slice(0, excess * 2));
    await this.history.clear();
    await this.history.addMessages(messages.slice(excess * 2));
    if (!summarize) return 0;
    const summary = await summarize(older, this.summary);
    if (summary?.texto) this.summary = summary.texto;
    return summary?.custoUsd ?? 0;
  }
}

/** Troca que entra na memória: respostas de conteúdo das camadas 6 a 8 */
export function isContentTurn(layer: number, result: Resultado, question: string): boolean {
  if (result.tema && TEMAS_SEM_LACUNA.has(result.tema)) return false;
  if (layer === 6 || layer === 7) return result.respostas.length > 0;
  // Na camada 8, só perguntas de conteúdo (as curtas só recebem "não entendi")
  return layer === 8 && pareceConteudo(question);
}

const memories = new Map<string, ConversationMemory>();

export function memoryFor(sessionId: string): ConversationMemory {
  let memory = memories.get(sessionId);
  if (!memory) {
    memory = new ConversationMemory();
    memories.set(sessionId, memory);
  }
  return memory;
}

export function deleteMemory(sessionId: string) {
  memories.delete(sessionId);
}

/** Apaga todas as memórias (usado nos testes) */
export function clearMemories() {
  memories.clear();
}
