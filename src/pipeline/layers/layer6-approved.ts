import { passaAprovada } from '../search.js';
import type { Camada } from '../context.js';
import {
  CONTINUACAO,
  ehAssuntoSemConteudo,
  ehCasoEspecifico,
  ehListaBeneficios,
  ehPerguntaComposta,
  mencionaTema,
} from '../conversation.js';
import { mensagens } from '../messages.js';

// Camada 6: respostas aprovadas, pela similaridade do buscador configurado (TF-IDF ou embeddings, ver rag/retriever.ts).
export const camada6Aprovadas: Camada = async (contexto) => {
  const { perfil, sessao, ranking, semNome, texto, limiares } = contexto;
  if (!perfil.cadastrado) return null;
  // Lista de benefícios (resolvida sem busca) e assunto de Pessoas sem conteúdo na base: nunca resposta pronta
  if (ehListaBeneficios(texto) || ehAssuntoSemConteudo(texto)) return null;

  const melhor = (await ranking())[0];
  if (!melhor || !passaAprovada(melhor, limiares)) return null;

  // Trava: só há resposta pronta se a pergunta cita o tema do item ("vale", "plano", "ticket"... em topics.json).
  // Sem tema, a pergunta pode ser de outro assunto com palavras parecidas: a camada 7 decide com o Claude.
  if (!mencionaTema(texto, melhor.item.tema)) {
    contexto.principal = melhor.item;
    return null;
  }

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

  // Continuação ou caso concreto da pessoa: a camada 7 aplica a regra em vez da resposta pronta.
  // Mensagem que depende da conversa ("e quanto custa isso?") nunca recebe resposta pronta, mesmo com score alto.
  // Pergunta com mais de um tema ou que pede conta ("somado", "diferença") também vai para a camada 7.
  if (contexto.rankingComContexto || ehCasoEspecifico(texto) || CONTINUACAO.test(texto) || ehPerguntaComposta(texto)) {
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
