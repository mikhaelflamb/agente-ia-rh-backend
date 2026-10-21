import 'dotenv/config';
import { z } from 'zod';

// Esquema das variáveis de ambiente aceitas pela API
const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3333),
  HOST: z.string().min(1).default('127.0.0.1'),
  // Aceita várias origens separadas por vírgula
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .transform((valor) =>
      valor
        .split(',')
        .map((origem) => origem.trim())
        .filter(Boolean),
    ),
  // Opcional: string vazia é tratada como ausente
  ANTHROPIC_API_KEY: z.preprocess(
    (valor) => (typeof valor === 'string' && valor.trim() === '' ? undefined : valor),
    z.string().optional(),
  ),
  ANTHROPIC_MODEL: z.string().min(1).default('claude-haiku-4-5'),
  // Limiares de similaridade da esteira (camadas 6 e 7)
  LIMIAR_APROVADA: z.coerce.number().min(0).max(1).default(0.55),
  LIMIAR_GERADA: z.coerce.number().min(0).max(1).default(0.25),
  NODE_ENV: z.string().default('development'),
});

const resultado = envSchema.safeParse(process.env);

if (!resultado.success) {
  console.error('Variáveis de ambiente inválidas:', z.flattenError(resultado.error).fieldErrors);
  process.exit(1);
}

export const env = resultado.data;
