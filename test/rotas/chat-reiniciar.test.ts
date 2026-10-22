import { describe, expect, it } from 'vitest';
import { criarAppDeTeste } from '../helpers/app.js';

// Casos cobertos:
// - a sessão é apagada e a próxima mensagem abre outra, pedindo confirmação de novo
// - sessaoId inexistente devolve { apagada: false }, sem erro 500
// - corpo sem sessaoId → 400 em português

const teste = criarAppDeTeste();

const reiniciar = (payload: object) =>
  teste.requisitar({ method: 'POST', url: '/api/chat/reiniciar', payload });

describe('POST /api/chat/reiniciar', () => {
  it('apaga a sessão', async () => {
    const sessaoId = await teste.identificar('bruno');
    const resposta = await reiniciar({ sessaoId });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({ apagada: true });

    const depois = await teste.enviar('bruno', 'oi', sessaoId);
    expect(depois.sessaoId).not.toBe(sessaoId);
    expect(depois.estadoSessao).toBe('aguardando-confirmacao');
  });

  it('sessaoId inexistente é tratado sem erro', async () => {
    const resposta = await reiniciar({ sessaoId: 'nao-existe' });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({ apagada: false });
  });

  it('corpo sem sessaoId devolve 400', async () => {
    const resposta = await reiniciar({});
    expect(resposta.statusCode).toBe(400);
    expect(resposta.json().erro).toContain('sessaoId');
  });
});
