import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { envSchema } from '../src/env.js';

// Rede de segurança da migração para inglês: o .env.example lista as mesmas variáveis que o env.ts aceita.
// Quando uma variável for renomeada, o .env.example muda no mesmo passo (e o nome antigo entra em src/legacy-env.ts).
// Casos cobertos:
// - toda variável do esquema está no .env.example, menos as exceções declaradas
// - o .env.example não tem variável que o esquema não conhece
// - nenhuma variável aparece duas vezes no .env.example

/** Variáveis do esquema que ficam fora do .env.example, com o motivo */
const NOT_IN_EXAMPLE: Record<string, string> = {
  NODE_ENV: 'definida pelo ambiente de execução (npm scripts, Vercel, vitest), não pelo .env',
};

const EXAMPLE_PATH = new URL('../.env.example', import.meta.url);

/** Nomes das variáveis definidas no arquivo (linhas NOME=valor), na ordem em que aparecem */
function exampleVariables(): string[] {
  return readFileSync(EXAMPLE_PATH, 'utf8')
    .split(/\r?\n/)
    .flatMap((line) => line.match(/^([A-Z][A-Z0-9_]*)=/)?.[1] ?? []);
}

const schemaVariables = Object.keys(envSchema.shape);

describe('.env.example x env.ts', () => {
  it('tem todas as variáveis do esquema, menos as exceções declaradas', () => {
    const expected = schemaVariables.filter((name) => !(name in NOT_IN_EXAMPLE)).sort();
    expect([...new Set(exampleVariables())].sort()).toEqual(expected);
  });

  it('as exceções existem no esquema', () => {
    for (const name of Object.keys(NOT_IN_EXAMPLE)) expect(schemaVariables).toContain(name);
  });

  it('nenhuma variável aparece duas vezes', () => {
    const variables = exampleVariables();
    expect(variables).toEqual([...new Set(variables)]);
  });
});
