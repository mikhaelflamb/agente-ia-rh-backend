import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Os testes nunca chamam o Claude de verdade, mesmo que o .env tenha a chave
    env: { ANTHROPIC_API_KEY: '' },
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Scripts manuais e a subida do servidor não rodam nos testes
      exclude: ['src/scripts/**', 'src/server.ts'],
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 80 },
    },
  },
});
