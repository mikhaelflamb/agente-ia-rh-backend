import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Os testes nunca chamam o Claude de verdade, mesmo que o .env tenha a chave,
    // e usam a busca TF-IDF (rápida e sem baixar o modelo de embeddings)
    env: { ANTHROPIC_API_KEY: '', RETRIEVER: 'tfidf' },
    // Os testes de embeddings baixam o modelo: rodam só em npm run test:rag
    exclude: [...configDefaults.exclude, 'test/rag/**'],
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
