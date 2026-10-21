import type { FastifyPluginAsync } from 'fastify';
import { env } from '../env.js';
import { orcamentoDiario } from '../esteira/gerador.js';

// Rota de verificação de saúde da API
export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async () => ({
    status: 'ok',
    servico: 'agente-ia-rh-backend',
    versao: '0.1.0',
    // Sem chave da Anthropic, o simulador usa respostas roteirizadas
    llm: env.ANTHROPIC_API_KEY ? 'claude' : 'roteirizado',
    modelo: env.ANTHROPIC_API_KEY ? env.ANTHROPIC_MODEL : undefined,
    gastoHojeUsd: orcamentoDiario.gastoHojeUsd(),
    orcamentoDiarioUsd: orcamentoDiario.limiteUsd,
    horario: new Date().toISOString(),
  }));
};
