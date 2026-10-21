import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { PerfilNaoEncontrado, processarMensagem } from '../esteira/pipeline.js';
import { listarAlertas, listarLacunas } from '../esteira/registros.js';
import { apagarSessao } from '../esteira/sessoes.js';

const entradaChat = z.object({
  perfilId: z.string().min(1),
  mensagem: z.string(),
  sessaoId: z.string().min(1).optional(),
});

const entradaReiniciar = z.object({ sessaoId: z.string().min(1) });

// Rotas do simulador de chat (esteira de camadas)
export const chatRoutes: FastifyPluginAsync = async (app) => {
  app.post('/chat', async (request, reply) => {
    const entrada = entradaChat.safeParse(request.body);
    if (!entrada.success) {
      return reply.code(400).send({ erro: 'Dados inválidos.', detalhes: z.flattenError(entrada.error).fieldErrors });
    }
    try {
      return await processarMensagem(entrada.data);
    } catch (erro) {
      if (erro instanceof PerfilNaoEncontrado) return reply.code(404).send({ erro: erro.message });
      throw erro;
    }
  });

  app.post('/chat/reiniciar', async (request, reply) => {
    const entrada = entradaReiniciar.safeParse(request.body);
    if (!entrada.success) return reply.code(400).send({ erro: 'Informe o sessaoId.' });
    return { apagada: apagarSessao(entrada.data.sessaoId) };
  });

  app.get('/alertas', async () => listarAlertas());
  app.get('/lacunas', async () => listarLacunas());
};
