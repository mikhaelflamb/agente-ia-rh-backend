// Nomes antigos das variáveis de ambiente (migração do código para o inglês, ver docs/glossario.md).
// Na etapa das variáveis, cada nome renomeado entra aqui (antigo → novo). A subida da API avisa no log quando o
// ambiente ainda define um nome antigo, para o .env local e a Vercel serem atualizados.
// Este módulo só avisa: não copia o valor do nome antigo para o novo.

/** Nome antigo → nome novo. Vazia até a etapa das variáveis de ambiente. */
export const LEGACY_ENV_VARS: Readonly<Record<string, string>> = {};

export interface LegacyEnvVar {
  legacyName: string;
  newName: string;
}

/** Nomes antigos definidos no ambiente, com o nome novo de cada um */
export function findLegacyEnvVars(
  environment: Record<string, string | undefined>,
  legacy: Readonly<Record<string, string>> = LEGACY_ENV_VARS,
): LegacyEnvVar[] {
  return Object.entries(legacy)
    .filter(([legacyName]) => environment[legacyName] !== undefined)
    .map(([legacyName, newName]) => ({ legacyName, newName }));
}
