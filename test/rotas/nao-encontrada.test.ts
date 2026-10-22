import { describe, expect, it } from 'vitest';
import { criarAppDeTeste } from '../helpers/app.js';

// Casos cobertos:
// - GET e POST em rota inexistente → 404 { erro: "Rota não encontrada." }

const teste = criarAppDeTeste();

describe('rota inexistente', () => {
  it.each([
    ['GET', '/api/nao-existe'],
    ['POST', '/api/chat/nao-existe'],
    ['GET', '/'],
  ] as const)('%s %s devolve 404 em JSON', async (method, url) => {
    const resposta = await teste.requisitar({ method, url });
    expect(resposta.statusCode).toBe(404);
    expect(resposta.json()).toEqual({ erro: 'Rota não encontrada.' });
  });
});
