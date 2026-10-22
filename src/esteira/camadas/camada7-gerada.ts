import { env } from '../../env.js';
import type { Camada } from '../contexto.js';

/** Abaixo disso, a resposta gerada não é usada e a pergunta vai para a camada 8 */
export const CONFIANCA_MINIMA = 0.5;

// Camada 7: resposta gerada a partir dos itens mais próximos (Claude, ou roteirizada sem chave)
export const camada7Gerada: Camada = async (contexto) => {
  const { perfil, sessao, mensagem, ranking, gerador, semNome } = contexto;
  if (!perfil.cadastrado) return null;

  // Itens sensíveis nunca entram numa resposta gerada
  const candidatos = ranking().filter(
    ({ item, similaridade }) => !item.sensivel && similaridade >= env.LIMIAR_GERADA,
  );
  if (candidatos.length === 0) return null;

  const gerada = await gerador.gerar(mensagem, perfil, candidatos, sessao.historico, { semNome });
  // O consumo conta mesmo quando a resposta é descartada
  contexto.llm = gerada.llm;
  contexto.custoLlmUsd += gerada.custoUsd;
  if (gerada.confianca < CONFIANCA_MINIMA) return null;

  sessao.semCertezaSeguidas = 0;
  return { respostas: [gerada.texto], confianca: gerada.confianca, itensUsados: gerada.itensUsados };
};
