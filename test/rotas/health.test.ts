import { describe, expect, it } from 'vitest';
import { criarAppDeTeste } from '../helpers/app.js';

// Casos cobertos:
// - 200 com status, servico, versao, llm, modelo, gastoHojeUsd e orcamentoDiarioUsd
// - sem chave da Anthropic, llm "roteirizado" e modelo null

const teste = criarAppDeTeste();

describe('GET /api/health', () => {
  it('responde 200 com todos os campos', async () => {
    const resposta = await teste.requisitar({ method: 'GET', url: '/api/health' });
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.json();
    for (const campo of ['status', 'servico', 'versao', 'llm', 'modelo', 'gastoHojeUsd', 'orcamentoDiarioUsd']) {
      expect(corpo).toHaveProperty(campo);
    }
    expect(corpo).toMatchObject({ status: 'ok', servico: 'agente-ia-rh-backend', gastoHojeUsd: 0 });
    expect(typeof corpo.versao).toBe('string');
    expect(corpo.orcamentoDiarioUsd).toBeGreaterThan(0);
  });

  it('sem chave da Anthropic usa o modo roteirizado', async () => {
    const corpo = (await teste.requisitar({ method: 'GET', url: '/api/health' })).json();
    expect(corpo.llm).toBe('roteirizado');
    expect(corpo.modelo).toBeNull();
  });
});
