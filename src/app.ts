import Fastify from 'fastify';
import cors from '@fastify/cors';
import type { StateStorage } from './storage/storage.js';
import { FileStateStorage } from './storage/file-storage.js';
import { RuntimeState } from './storage/runtime-state.js';
import { env } from './env.js';
import { registrarTratamentoDeErros } from './errors.js';
import { findLegacyEnvVars } from './legacy-env.js';
import { orcamentoDiario, type GeradorResposta } from './pipeline/generator.js';
import { definirBuscador, definirGerador } from './pipeline/pipeline.js';
import { createRetriever, type Retriever } from './rag/retriever.js';
import { healthRoutes } from './routes/health.js';
import { baseRoutes } from './routes/knowledge-base.js';
import { chatRoutes } from './routes/chat.js';

interface OpcoesApp {
  /** false desliga os logs (usado nos testes) */
  logger?: boolean;
  /** Gerador da camada 7; sem ele, o padrão pela configuração do .env */
  gerador?: GeradorResposta;
  /** Buscador da esteira; sem ele, o configurado em RETRIEVER (com embeddings, indexa a base ao subir) */
  buscador?: Retriever;
  /** Onde fica o gasto do dia e os bloqueios; sem ele, o arquivo de ESTADO_ARQUIVO (os testes usam a memória) */
  armazenamento?: StateStorage;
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

  // Migração para o inglês: avisa quando o ambiente ainda usa o nome antigo de uma variável (src/legacy-env.ts)
  for (const { legacyName, newName } of findLegacyEnvVars(process.env)) {
    app.log.warn({ legacyName, newName }, 'legacy environment variable in use: rename it');
  }

  definirGerador(opcoes.gerador);
  definirBuscador(opcoes.buscador ?? (await createRetriever(env.RETRIEVER, { info: (mensagem) => app.log.info(mensagem) })));

  // Gasto do dia e bloqueios voltam do armazenamento; arquivo ausente ou ilegível sobe vazio, com aviso no log
  const registro = { warn: (mensagem: string) => app.log.warn(mensagem) };
  const estado = new RuntimeState(
    opcoes.armazenamento ?? new FileStateStorage(env.ESTADO_ARQUIVO, registro),
    orcamentoDiario,
    registro,
  );
  await estado.load();
  // Ao fechar (Ctrl+C, SIGTERM), espera a última gravação terminar
  app.addHook('onClose', async () => {
    estado.shutdown();
    await estado.waitForWrites();
  });

  registrarTratamentoDeErros(app);
  await app.register(cors, { origin: env.CORS_ORIGIN });

  // Todas as rotas ficam sob o prefixo /api
  await app.register(healthRoutes, { prefix: '/api' });
  await app.register(baseRoutes, { prefix: '/api' });
  await app.register(chatRoutes, { prefix: '/api' });

  return app;
}
