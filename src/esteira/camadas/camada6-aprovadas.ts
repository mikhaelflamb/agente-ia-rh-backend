import { passaAprovada } from '../busca.js';
import type { Camada } from '../contexto.js';
import { ehCasoEspecifico } from '../conversa.js';
import { mensagens } from '../mensagens.js';

// Camada 6: respostas aprovadas, pela similaridade do buscador configurado (TF-IDF ou embeddings, ver rag/buscador.ts).
export const camada6Aprovadas: Camada = async (contexto) => {
  const { perfil, sessao, ranking, semNome, texto, limiares } = contexto;
  if (!perfil.cadastrado) return null;

  const melhor = (await ranking())[0];
  if (!melhor || !passaAprovada(melhor, limiares)) return null;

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

  // Continuação ou caso concreto da pessoa: a camada 7 aplica a regra em vez da resposta pronta
  if (contexto.rankingComContexto || ehCasoEspecifico(texto)) {
    contexto.principal = melhor.item;
    return null;
  }

  sessao.semCertezaSeguidas = 0;
  const abertura = nome && mensagens.aberturas[sessao.historico.length % mensagens.aberturas.length](nome);
  return {
    respostas: [abertura ? `${abertura} ${melhor.item.respostaAprovada}` : melhor.item.respostaAprovada],
    confianca: melhor.similaridade,
    itensUsados: [melhor.item],
  };
};
