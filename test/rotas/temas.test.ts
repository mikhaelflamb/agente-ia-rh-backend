import { describe, expect, it } from 'vitest';
import { criarAppDeTeste } from '../helpers/app.js';

// Casos cobertos:
// - 200 com os 9 temas em ordem e a situação de cada um

const teste = criarAppDeTeste();

describe('GET /api/temas', () => {
  it('responde 200 com os 9 temas em ordem e as situações corretas', async () => {
    const resposta = await teste.requisitar({ method: 'GET', url: '/api/temas' });
    expect(resposta.statusCode).toBe(200);
    const temas = resposta.json() as { ordem: number; nome: string; situacao: string }[];
    expect(temas.map((tema) => tema.ordem)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(temas[0]).toEqual({ ordem: 1, nome: 'Vale Alimentação / Refeição', situacao: 'piloto' });
    expect(temas[8]).toEqual({ ordem: 9, nome: 'Plano de Saúde', situacao: 'aguarda-definicoes' });
    for (const tema of temas.slice(1, 8)) expect(tema.situacao).toBe('a-preencher');
  });
});
