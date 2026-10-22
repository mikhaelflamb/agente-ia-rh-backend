import { env } from '../../env.js';
import type { ItemRelevante } from '../busca.js';
import type { Camada, Contexto } from '../contexto.js';
import { ehCurta, pareceContinuacao, TEMAS_SEM_LACUNA } from '../conversa.js';

/** Abaixo disso, a resposta gerada não é usada e a pergunta vai para a camada 8 */
export const CONFIANCA_MINIMA = 0.5;

/** Itens que vão para o gerador, ou null quando a mensagem não tem o que gerar */
function escolherCandidatos({ ranking, principal, sessao, texto }: Contexto): ItemRelevante[] | null {
  // Itens sensíveis nunca entram numa resposta gerada
  const candidatos = ranking().filter(
    ({ item, similaridade }) => !item.sensivel && similaridade >= env.LIMIAR_GERADA,
  );
  if (principal) {
    // O item achado pela camada 6 vai na frente, para a resposta ser aplicada ao caso da pessoa
    const indice = candidatos.findIndex(({ item }) => item.id === principal.id);
    if (indice > 0) candidatos.unshift(...candidatos.splice(indice, 1));
  }
  if (candidatos.length > 0) return candidatos;

  // Continuação da resposta anterior: usa os itens do tema dela
  const anterior = sessao.ultimaResposta;
  if (anterior && pareceContinuacao(texto)) {
    return anterior.itensUsados
      .filter((item) => !item.sensivel)
      .map((item) => ({ item, similaridade: anterior.confianca }));
  }
  // Mensagem curta sem tema: pode ser só condução da conversa, que o gerador reconhece
  return ehCurta(texto) ? [] : null;
}

// Camada 7: resposta gerada a partir dos itens mais próximos (Claude, ou roteirizada sem chave)
export const camada7Gerada: Camada = async (contexto) => {
  const { perfil, sessao, mensagem, gerador, semNome } = contexto;
  if (!perfil.cadastrado) return null;

  const candidatos = escolherCandidatos(contexto);
  if (!candidatos) return null;

  const gerada = await gerador.gerar(mensagem, perfil, candidatos, sessao.historico, { semNome });
  // O consumo conta mesmo quando a resposta é descartada
  contexto.llm = gerada.llm;
  contexto.custoLlmUsd += gerada.custoUsd;
  if (gerada.confianca < CONFIANCA_MINIMA) return null;

  // Condução, fora de escopo e dado pessoal não contam para o transbordo, nem para um lado nem para o outro
  if (gerada.tema && TEMAS_SEM_LACUNA.has(gerada.tema)) {
    return { respostas: [gerada.texto], confianca: gerada.confianca, itensUsados: [], tema: gerada.tema };
  }

  sessao.semCertezaSeguidas = 0;
  return {
    respostas: [gerada.texto],
    confianca: gerada.confianca,
    itensUsados: gerada.itensUsados,
    tema: gerada.tema,
  };
};
