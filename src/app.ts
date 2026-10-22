import Fastify from 'fastify';
import cors from '@fastify/cors';
import { env } from './env.js';
import { registrarTratamentoDeErros } from './erros.js';
import type { GeradorResposta } from './esteira/gerador.js';
import { definirGerador } from './esteira/pipeline.js';
import { healthRoutes } from './routes/health.js';
import { baseRoutes } from './routes/base.js';
import { chatRoutes } from './routes/chat.js';

interface OpcoesApp {
  /** false desliga os logs (usado nos testes) */
  logger?: boolean;
  /** Gerador da camada 7; sem ele, o padrão pela configuração do .env */
  gerador?: GeradorResposta;
}

// Cria e configura a instância do Fastify
export async function buildApp(opcoes: OpcoesApp = {}) {
  const emProducao = env.NODE_ENV === 'production';

  const app = Fastify({
    // Corpo das requisições limitado a 10 KB
    bodyLimit: 10 * 1024,
    // Em desenvolvimento usa pino-pretty para logs legíveis
    logger:
      opcoes.logger === false
        ? false
        : emProducao
          ? true
          : {
              transport: {
                target: 'pino-pretty',
                options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
              },
            },
  });

  definirGerador(opcoes.gerador);
  registrarTratamentoDeErros(app);
  await app.register(cors, { origin: env.CORS_ORIGIN });

  // Todas as rotas ficam sob o prefixo /api
  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(baseRoutes, { prefix: '/api' });
  await app.register(chatRoutes, { prefix: '/api' });

  return app;
}
