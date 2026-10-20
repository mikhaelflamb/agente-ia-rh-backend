import { buildApp } from './app.js';
import { env } from './env.js';

// Inicializa o servidor HTTP
async function main() {
  const app = await buildApp();

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
  } catch (erro) {
    app.log.error(erro);
    process.exit(1);
  }
}

main().catch((erro) => {
  console.error('Falha ao iniciar o servidor:', erro);
  process.exit(1);
});
