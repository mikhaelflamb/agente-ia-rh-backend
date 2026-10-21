import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { ErroHttp, validar } from '../erros.js';
import { PerfilNaoEncontrado, processarMensagem } from '../esteira/pipeline.js';
import { listarAlertas, listarLacunas } from '../esteira/registros.js';
import { apagarSessao } from '../esteira/sessoes.js';

const entradaChat = z.object({
  perfilId: z.string().min(1),
  mensagem: z.string(),
  sessaoId: z.string().min(1).optional(),
});

const entradaReiniciar = z.object({ sessaoId: z.string().min(1) });

/** Caracteres da mensagem do colaborador que podem ir para o log */
const TRECHO_NO_LOG = 40;

// Rotas do simulador de chat (esteira de camadas)
export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.post('/chat', async (request) => {
    const entrada = validar(entradaChat, request.body);
    const inicio = performance.now();
    try {
      const saida = await processarMensagem(entrada);
      const { llm } = saida;
      request.log.info(
        {
          perfilId: entrada.perfilId,
          trecho: entrada.mensagem.slice(0, TRECHO_NO_LOG),
          camada: saida.camada,
          modoLlm: llm.modo,
          tokensEntrada: llm.tokensEntrada,
          tokensSaida: llm.tokensSaida,
          tokensCacheLeitura: llm.tokensCacheLeitura,
          tokensCacheEscrita: llm.tokensCacheEscrita,
          custoUsd: saida.custo.llmUsd,
          duracaoMs: Math.round(performance.now() - inicio),
        },
        'mensagem do chat',
      );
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

  app.get('/alertas', async () => listarAlertas());
  app.get('/lacunas', async () => listarLacunas());
};
