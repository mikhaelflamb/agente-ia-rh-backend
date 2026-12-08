import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/env.js';
import { confirmacaoCerta, criarAppDeTeste } from '../helpers/app.js';

// Casos cobertos (POST /api/chat, bloqueio e limite por perfil):
// - 3 confirmações erradas e nova mensagem sem sessaoId: continua bloqueado
// - 3 confirmações erradas, /api/chat/reiniciar e nova mensagem: continua bloqueado
// - tentativas erradas se acumulam entre sessões do mesmo perfil
// - bloqueio de um perfil não afeta outro
// - perfil bloqueado recebe a mensagem de bloqueio sem passar pelas outras camadas, mesmo numa sessão já identificada
// - depois de BLOQUEIO_MINUTOS, volta a pedir confirmação (relógio simulado)
// - o limite de 10 mensagens por minuto não é driblado trocando de sessão

const teste = criarAppDeTeste();
const { enviar } = teste;

const ERRADAS = ['01/01/2000, 999', '02/01/2000, 999', '03/01/2000, 999'];

/** Abre uma sessão do perfil e erra a confirmação 3 vezes; devolve o sessaoId */
async function bloquear(perfilId: string): Promise<string> {
  const { sessaoId } = await enviar(perfilId, 'oi');
  let saida;
  for (const errada of ERRADAS) saida = await enviar(perfilId, errada, sessaoId);
  expect(saida?.estadoSessao).toBe('bloqueado');
  return sessaoId;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('POST /api/chat: bloqueio por perfil', () => {
  it('nova mensagem sem sessaoId continua bloqueada', async () => {
    const sessaoId = await bloquear('bruno');
    const nova = await enviar('bruno', 'oi');
    expect(nova.sessaoId).not.toBe(sessaoId);
    expect(nova.camada).toBe(2);
    expect(nova.estadoSessao).toBe('bloqueado');
    expect(nova.respostas[0]).toContain('bloqueado');
    expect((await enviar('bruno', confirmacaoCerta('bruno'), nova.sessaoId)).estadoSessao).toBe('bloqueado');
  });

  it('reiniciar a conversa não libera o perfil', async () => {
    const sessaoId = await bloquear('carla');
    await teste.requisitar({ method: 'POST', url: '/api/chat/reiniciar', payload: { sessaoId } });
    const nova = await enviar('carla', 'qual o valor do vale?');
    expect(nova.estadoSessao).toBe('bloqueado');
  });

  it('as tentativas erradas se acumulam entre sessões', async () => {
    const primeira = await enviar('ana', 'oi');
    await enviar('ana', ERRADAS[0], primeira.sessaoId);
    await enviar('ana', ERRADAS[1], primeira.sessaoId);
    const segunda = await enviar('ana', 'oi');
    const saida = await enviar('ana', ERRADAS[2], segunda.sessaoId);
    expect(saida.estadoSessao).toBe('bloqueado');
  });

  it('o bloqueio de um perfil não afeta outro', async () => {
    await bloquear('bruno');
    expect(await teste.identificar('carla')).toBeTruthy();
  });

  it('bloqueia também a sessão já identificada, sem passar pelas outras camadas', async () => {
    const identificada = await teste.identificar('diego');
    await bloquear('diego');
    const saida = await enviar('diego', 'qual meu plano de saúde?', identificada);
    expect(saida.camada).toBe(2);
    expect(saida.estadoSessao).toBe('bloqueado');
    expect(saida.trilha.map((passo) => passo.resultado)).toEqual([
      'pulou', 'resolveu', 'pulou', 'pulou', 'pulou', 'pulou', 'pulou', 'pulou',
    ]);
  });

  it('depois de BLOQUEIO_MINUTOS, volta a pedir confirmação', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const sessaoId = await bloquear('bruno');

    vi.setSystemTime(Date.now() + (env.BLOQUEIO_MINUTOS - 1) * 60 * 1000);
    expect((await enviar('bruno', 'oi', sessaoId)).estadoSessao).toBe('bloqueado');

    vi.setSystemTime(Date.now() + 2 * 60 * 1000);
    const saida = await enviar('bruno', 'oi', sessaoId);
    expect(saida.estadoSessao).toBe('aguardando-confirmacao');
    expect(saida.respostas[0]).toContain('data de nascimento');
    // As tentativas zeraram: a próxima errada avisa que restam 2
    expect((await enviar('bruno', ERRADAS[0], sessaoId)).respostas[0]).toContain('2 tentativas');
  });
});

describe('POST /api/chat: limite por minuto por perfil', () => {
  it('trocar de sessão não zera a contagem', async () => {
    for (let i = 0; i < env.LIMITE_POR_MINUTO; i++) {
      const saida = await enviar('bruno', 'oi');
      expect(saida.camada).not.toBe(1);
    }
    const saida = await enviar('bruno', 'oi');
    expect(saida.camada).toBe(1);
    expect(saida.respostas[0]).toContain('muitas mensagens');
    // Outro perfil não é afetado
    expect((await enviar('ana', 'oi')).camada).toBe(2);
  });
});
