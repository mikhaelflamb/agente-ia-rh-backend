import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { buscarPerfil } from '../data/carregar.js';
import { ErroHttp, validar } from '../erros.js';
import { desbloquearPerfil } from '../esteira/controle-perfil.js';
import { mensagens } from '../esteira/mensagens.js';
import { MENSAGEM_OMITIDA, PerfilNaoEncontrado, processarMensagem, type SaidaChat } from '../esteira/pipeline.js';
import { listarAlertas, listarLacunas } from '../esteira/registros.js';
import { apagarSessao, obterSessao } from '../esteira/sessoes.js';
import { mascararDadosPessoais } from '../seguranca/mascarar.js';

const entradaChat = z.object({
  perfilId: z.string().min(1),
  mensagem: z.string(),
  sessaoId: z.string().min(1).optional(),
});

const entradaReiniciar = z.object({ sessaoId: z.string().min(1) });

const entradaDesbloquear = z.object({ perfilId: z.string().min(1) });

const entradaAtendente = z.discriminatedUnion('acao', [
  z.object({ sessaoId: z.string().min(1), acao: z.literal('responder'), mensagem: z.string().trim().min(1) }),
  z.object({ sessaoId: z.string().min(1), acao: z.literal('encerrar') }),
]);

/** Caracteres da mensagem do colaborador que podem ir para o log */
const TRECHO_NO_LOG = 40;

/**
 * Linha de log de cada mensagem. O modo da LLM e os tokens só aparecem quando a camada 7 chamou o gerador,
 * inclusive quando a resposta foi descartada e a mensagem terminou na camada 8 (o custo da chamada conta igual);
 * sem chamada, modoLlm é "nao-usada" (antes saía o modo configurado, o que parecia uso do Claude).
 */
export function camposDoLog(perfilId: string, mensagem: string, saida: SaidaChat, duracaoMs: number) {
  const usouCamada7 = saida.camada === 7 || saida.llmUsada;
  const { llm } = saida;
  return {
    perfilId,
    // Identificação nunca vai para o log; nas demais, mascara antes de cortar (o corte não deixa meio CPF à mostra)
    trecho: saida.mensagemDeIdentificacao
      ? MENSAGEM_OMITIDA
      : mascararDadosPessoais(mensagem).slice(0, TRECHO_NO_LOG),
    camada: saida.camada,
    modoLlm: usouCamada7 ? llm.modo : 'nao-usada',
    ...(usouCamada7 && {
      tokensEntrada: llm.tokensEntrada,
      tokensSaida: llm.tokensSaida,
      tokensCacheLeitura: llm.tokensCacheLeitura,
      tokensCacheEscrita: llm.tokensCacheEscrita,
    }),
    // Reescrita e resumo também custam, mesmo sem a camada 7 (ex.: resumo da memória numa resposta da camada 6)
    ...(llm.chamadas?.length && { chamadas: llm.chamadas }),
    custoUsd: saida.custo.llmUsd,
    duracaoMs,
    ...(saida.limiteExcedido && { limiteExcedido: true }),
  };
}

// Rotas do simulador de chat (esteira de camadas)
export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.post('/chat', async (request) => {
    const entrada = validar(entradaChat, request.body);
    const inicio = performance.now();
    try {
      const saida = await processarMensagem(entrada);
      const campos = camposDoLog(entrada.perfilId, entrada.mensagem, saida, Math.round(performance.now() - inicio));
      // Com o atendente ativo, a mensagem acima do limite é encaminhada mesmo assim: só fica o aviso no log
      if (saida.limiteExcedido) request.log.warn(campos, 'limite por minuto excedido com o atendente ativo');
      else request.log.info(campos, 'mensagem do chat');
      // Marcação só para o log: não vai para o JSON
      delete saida.mensagemDeIdentificacao;
      return saida;
    } catch (erro) {
      if (erro instanceof PerfilNaoEncontrado) throw new ErroHttp(404, erro.message);
      throw erro;
    }
  });

  app.post('/chat/reiniciar', async (request) => {
    const { sessaoId } = validar(entradaReiniciar, request.body);
    return { apagada: apagarSessao(sessaoId) };
  });

  // Só para a demonstração: no produto, quem libera o colaborador bloqueado é o RH
  app.post('/chat/desbloquear', async (request) => {
    const { perfilId } = validar(entradaDesbloquear, request.body);
    if (!buscarPerfil(perfilId)) throw new ErroHttp(404, `Perfil "${perfilId}" não encontrado.`);
    return { perfilId, estavaBloqueado: desbloquearPerfil(perfilId) };
  });

  // Só para a demonstração: simula o atendente humano respondendo ou encerrando o transbordo
  app.post('/chat/atendente', async (request) => {
    const entrada = validar(entradaAtendente, request.body);
    const sessao = obterSessao(entrada.sessaoId);
    if (!sessao) throw new ErroHttp(404, 'Sessão não encontrada.');
    if (sessao.estado !== 'com-atendente') throw new ErroHttp(409, 'A sessão não está com o atendente.');

    const horario = new Date().toISOString();
    if (entrada.acao === 'responder') {
      const mensagem = { autor: 'atendente' as const, texto: entrada.mensagem, horario };
      sessao.mensagensAtendente.push(mensagem);
      return { sessaoId: sessao.id, estadoSessao: sessao.estado, mensagem };
    }

    sessao.estado = 'identificado';
    sessao.semCertezaSeguidas = 0;
    return {
      sessaoId: sessao.id,
      estadoSessao: sessao.estado,
      mensagem: { autor: 'bot' as const, texto: mensagens.encerradoPeloAtendente, horario },
    };
  });

  app.get('/alertas', async () => listarAlertas());
  app.get('/lacunas', async () => listarLacunas());
};
