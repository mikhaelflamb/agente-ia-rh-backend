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
export const JANELA_TROCAS = 6;

export type Resumidor = (trocas: Troca[], resumoAnterior?: string) => Promise<RespostaAuxiliar | null>;

function paraTrocas(mensagens: BaseMessage[]): Troca[] {
  const trocas: Troca[] = [];
  for (let i = 0; i + 1 < mensagens.length; i += 2) {
    trocas.push({ pergunta: String(mensagens[i].content), respostas: [String(mensagens[i + 1].content)] });
  }
  return trocas;
}

export class MemoriaConversa {
  readonly historico = new InMemoryChatMessageHistory();
  /** Resumo das trocas que saíram da janela */
  resumo?: string;

  async trocas(): Promise<Troca[]> {
    return paraTrocas(await this.historico.getMessages());
  }

  /** Guarda a troca; acima da janela, resume as antigas (se houver resumidor) ou as descarta. Devolve o custo. */
  async adicionar(troca: Troca, resumir?: Resumidor): Promise<number> {
    await this.historico.addMessages([new HumanMessage(troca.pergunta), new AIMessage(troca.respostas.join(' '))]);
    const mensagens = await this.historico.getMessages();
    const excesso = mensagens.length / 2 - JANELA_TROCAS;
    if (excesso <= 0) return 0;

    const antigas = paraTrocas(mensagens.slice(0, excesso * 2));
    await this.historico.clear();
    await this.historico.addMessages(mensagens.slice(excesso * 2));
    if (!resumir) return 0;
    const resumo = await resumir(antigas, this.resumo);
    if (resumo?.texto) this.resumo = resumo.texto;
    return resumo?.custoUsd ?? 0;
  }
}

/** Troca que entra na memória: respostas de conteúdo das camadas 6 a 8 */
export function ehTrocaDeConteudo(camada: number, resultado: Resultado, pergunta: string): boolean {
  if (resultado.tema && TEMAS_SEM_LACUNA.has(resultado.tema)) return false;
  if (camada === 6 || camada === 7) return resultado.respostas.length > 0;
  // Na camada 8, só perguntas de conteúdo (as curtas só recebem "não entendi")
  return camada === 8 && pareceConteudo(pergunta);
}

const memorias = new Map<string, MemoriaConversa>();

export function memoriaDa(sessaoId: string): MemoriaConversa {
  let memoria = memorias.get(sessaoId);
  if (!memoria) {
    memoria = new MemoriaConversa();
    memorias.set(sessaoId, memoria);
  }
  return memoria;
}

export function apagarMemoria(sessaoId: string) {
  memorias.delete(sessaoId);
}

/** Apaga todas as memórias (usado nos testes) */
export function limparMemorias() {
  memorias.clear();
}
