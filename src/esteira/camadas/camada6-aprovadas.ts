import { env } from '../../env.js';
import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';

// Camada 6: respostas aprovadas, por similaridade lexical (TF-IDF, ver busca.ts).
// Em produção, a similaridade viria de embeddings semânticos.
export const camada6Aprovadas: Camada = async ({ perfil, sessao, ranking, semNome }) => {
  if (!perfil.cadastrado) return null;

  const melhor = ranking()[0];
  if (!melhor || melhor.similaridade < env.LIMIAR_APROVADA) return null;

  const nome = semNome ? undefined : perfil.primeiroNome;
  if (melhor.item.sensivel) {
    sessao.estado = 'com-atendente';
    sessao.semCertezaSeguidas = 0;
    return {
      respostas: [mensagens.itemSensivel(nome)],
      transbordo: true,
      confianca: melhor.similaridade,
      itensUsados: [melhor.item],
    };
  }

  sessao.semCertezaSeguidas = 0;
  const abertura = nome && mensagens.aberturas[sessao.historico.length % mensagens.aberturas.length](nome);
  return {
    respostas: [abertura ? `${abertura} ${melhor.item.respostaAprovada}` : melhor.item.respostaAprovada],
    confianca: melhor.similaridade,
    itensUsados: [melhor.item],
  };
};
