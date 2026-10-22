import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
});

describe('rotas de leitura', () => {
  it('GET /perfis não contém o campo confirmacao em nenhum perfil', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/api/perfis' });
    expect(resposta.statusCode).toBe(200);
    const perfis = resposta.json() as Record<string, unknown>[];
    expect(perfis.length).toBe(5);
    for (const perfil of perfis) expect(perfil).not.toHaveProperty('confirmacao');
  });

  it('GET /base?perfilId filtra pelo perfil', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/api/base?perfilId=diego' });
    const ids = (resposta.json().itens as { id: string }[]).map((item) => item.id);
    expect(ids).toContain('ps-sem-plano');
    expect(ids).not.toContain('va-valor');
  });

  it.each(['/api/base', '/api/base?perfilId=carla'])('%s não expõe a observação dos itens', async (url) => {
    const itens = (await app.inject({ method: 'GET', url })).json().itens as Record<string, unknown>[];
    expect(itens.some((item) => item.id === 'ps-nqc3')).toBe(true);
    for (const item of itens) expect(item).not.toHaveProperty('observacao');
  });

  it('GET /base com perfil inexistente devolve 404 em português', async () => {
    const resposta = await app.inject({ method: 'GET', url: '/api/base?perfilId=xyz' });
    expect(resposta.statusCode).toBe(404);
    expect(resposta.json().erro).toContain('não encontrado');
  });

  it('GET /temas devolve os 9 temas em ordem', async () => {
    const temas = (await app.inject({ method: 'GET', url: '/api/temas' })).json() as { ordem: number }[];
    expect(temas.map((tema) => tema.ordem)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
