import { defineConfig } from 'vitest/config';

// npm run test:rag: testes do BuscadorEmbeddings. Na primeira vez, baixam o modelo para .cache/
export default defineConfig({
  test: {
    env: { ANTHROPIC_API_KEY: '', RETRIEVER: 'embeddings' },
    include: ['test/rag/**/*.test.ts'],
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
