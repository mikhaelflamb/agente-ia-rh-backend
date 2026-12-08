import { describe, expect, it } from 'vitest';
import { findLegacyEnvVars, LEGACY_ENV_VARS } from '../src/legacy-env.js';

// Aviso de nomes antigos de variáveis de ambiente (migração para o inglês). Casos cobertos:
// - nome antigo definido no ambiente gera aviso com o nome novo
// - nome antigo ausente não gera aviso
// - só o nome novo definido não gera aviso
// - nome antigo com valor vazio também gera aviso (a variável existe no .env)
// - a lista começa vazia nesta etapa

const LEGACY = { LIMIAR_APROVADA: 'APPROVED_THRESHOLD', RETRIEVER_ANTIGO: 'RETRIEVER' };

describe('findLegacyEnvVars', () => {
  it('nome antigo presente gera aviso com o nome novo', () => {
    expect(findLegacyEnvVars({ LIMIAR_APROVADA: '0.55', PORT: '3333' }, LEGACY)).toEqual([
      { legacyName: 'LIMIAR_APROVADA', newName: 'APPROVED_THRESHOLD' },
    ]);
  });

  it('nome antigo ausente não gera aviso', () => {
    expect(findLegacyEnvVars({ PORT: '3333' }, LEGACY)).toEqual([]);
  });

  it('só o nome novo definido não gera aviso', () => {
    expect(findLegacyEnvVars({ APPROVED_THRESHOLD: '0.55' }, LEGACY)).toEqual([]);
  });

  it('nome antigo com valor vazio também gera aviso', () => {
    expect(findLegacyEnvVars({ RETRIEVER_ANTIGO: '' }, LEGACY)).toEqual([{ legacyName: 'RETRIEVER_ANTIGO', newName: 'RETRIEVER' }]);
  });

  it('a lista de nomes antigos começa vazia', () => {
    expect(LEGACY_ENV_VARS).toEqual({});
    expect(findLegacyEnvVars({ LIMIAR_APROVADA: '0.55' })).toEqual([]);
  });
});
