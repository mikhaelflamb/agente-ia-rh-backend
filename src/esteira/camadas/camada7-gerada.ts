import { env } from '../../env.js';
import type { Camada } from '../contexto.js';

/** Abaixo disso, a resposta gerada não é usada e a pergunta vai para a camada 8 */
export const CONFIANCA_MINIMA = 0.35;

// Camada 7: resposta gerada a partir dos itens mais próximos (roteirizada nesta fase)
export const camada7Gerada: Camada = async ({ perfil, sessao, mensagem, ranking, gerador }) => {
  if (!perfil.cadastrado) return null;

  // Itens sensíveis nunca entram numa resposta gerada
  const candidatos = ranking().filter(
    ({ item, similaridade }) => !item.sensivel && similaridade >= env.LIMIAR_GERADA,
  );
  if (candidatos.length === 0) return null;

  const gerada = await gerador.gerar(mensagem, perfil, candidatos, sessao.historico);
  if (gerada.confianca < CONFIANCA_MINIMA) return null;

  sessao.semCertezaSeguidas = 0;
  return { respostas: [gerada.texto], confianca: gerada.confianca, itensUsados: gerada.itensUsados };
};
