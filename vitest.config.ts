import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Os testes nunca chamam o Claude de verdade, mesmo que o .env tenha a chave
    env: { ANTHROPIC_API_KEY: '' },
  },
});
