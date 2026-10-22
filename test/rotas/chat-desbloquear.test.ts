import { describe, expect, it } from 'vitest';
import { criarAppDeTeste } from '../helpers/app.js';

// Casos cobertos (POST /api/chat/desbloquear, só na demonstração; no produto, o RH libera):
// - libera o perfil bloqueado: a sessão volta a pedir confirmação e a confirmação certa identifica
// - perfil sem bloqueio responde estavaBloqueado false
// - perfil inexistente → 404; corpo sem perfilId → 400

const teste = criarAppDeTeste();

const desbloquear = (payload: object) =>
  teste.requisitar({ method: 'POST', url: '/api/chat/desbloquear', payload });

describe('POST /api/chat/desbloquear', () => {
  it('libera o perfil bloqueado', async () => {
    const { sessaoId } = await teste.enviar('bruno', 'oi');
    for (const errada of ['01/01/2000, 999', '02/01/2000, 999', '03/01/2000, 999']) {
      await teste.enviar('bruno', errada, sessaoId);
    }

    const resposta = await desbloquear({ perfilId: 'bruno' });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({ perfilId: 'bruno', estavaBloqueado: true });

    const saida = await teste.enviar('bruno', 'oi', sessaoId);
    expect(saida.estadoSessao).toBe('aguardando-confirmacao');
    expect(await teste.identificar('bruno')).toBeTruthy();
  });

  it('perfil sem bloqueio responde estavaBloqueado false', async () => {
    expect((await desbloquear({ perfilId: 'ana' })).json()).toEqual({ perfilId: 'ana', estavaBloqueado: false });
  });

  it('perfil inexistente devolve 404', async () => {
    const resposta = await desbloquear({ perfilId: 'xyz' });
    expect(resposta.statusCode).toBe(404);
    expect(resposta.json()).toEqual({ erro: 'Perfil "xyz" não encontrado.' });
  });

  it('corpo sem perfilId devolve 400', async () => {
    const resposta = await desbloquear({});
    expect(resposta.statusCode).toBe(400);
    expect(resposta.json().erro).toContain('perfilId');
  });
});
