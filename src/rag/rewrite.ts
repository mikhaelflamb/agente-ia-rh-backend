import { CONTINUACAO } from '../pipeline/conversation.js';
import type { GeradorResposta } from '../pipeline/generator.js';
import type { Troca } from '../pipeline/sessions.js';

// Reescrita da pergunta antes da busca: uma continuação ("como falei", "nesse caso", "e quanto custa isso?")
// vira uma pergunta completa e independente, montada pelo Claude a partir da memória da conversa.

// Pronomes que apontam para algo dito antes; só contam quando a mensagem não tem tema próprio
const PRONOMES = /\b(isso|isto|disso|nisso|esse|essa|esses|essas|nesse|nessa|ele|ela|dele|dela|nele|nela|o mesmo|a mesma)\b/;

/** Continuação explícita, ou pronome numa mensagem cuja busca direta não achou tema (nada relevante para a camada 7) */
export function precisaReescrever(texto: string, temTemaProprio: boolean): boolean {
  return CONTINUACAO.test(texto) || (PRONOMES.test(texto) && !temTemaProprio);
}

export interface PerguntaReescrita {
  pergunta: string;
  custoUsd: number;
}

/** Pede a reescrita ao gerador (Claude); null sem chave, sem histórico ou quando a chamada falha */
export async function reescreverPergunta(
  gerador: GeradorResposta,
  mensagem: string,
  historico: Troca[],
  resumo?: string,
): Promise<PerguntaReescrita | null> {
  if (!gerador.reescrever || (historico.length === 0 && !resumo)) return null;
  const reescrita = await gerador.reescrever(mensagem, historico, resumo);
  if (!reescrita) return null;
  return { pergunta: reescrita.texto, custoUsd: reescrita.custoUsd };
}
