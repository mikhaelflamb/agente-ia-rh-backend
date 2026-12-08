import { z } from 'zod';

// Estado que sobrevive ao reinício: gasto do dia com o Claude e tentativas/bloqueios por perfil.
// A memória é a fonte da verdade durante a execução; o armazenamento só guarda e devolve o snapshot.
// Para trocar por Redis ou Postgres, basta outra implementação desta interface (as camadas não mudam).
// Com mais de uma instância, esta interface precisa virar operações assíncronas por chave.

export const stateSchema = z.object({
  /** Gasto do dia no fuso America/Sao_Paulo ("AAAA-MM-DD") */
  orcamento: z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), gastoUsd: z.number().min(0) }).optional(),
  /** Por perfil (no produto, por telefone): confirmações erradas e horário (ms) do fim do bloqueio */
  perfis: z.record(
    z.string(),
    z.object({ tentativasErradas: z.number().int().min(0), bloqueadoAte: z.number().optional() }),
  ),
});

export type PersistedState = z.infer<typeof stateSchema>;

export const emptyState = (): PersistedState => ({ perfis: {} });

export interface StateStorage {
  /** Devolve o último estado salvo; sem estado (ou ilegível), o estado vazio */
  load(): Promise<PersistedState>;
  save(state: PersistedState): Promise<void>;
}

/** Só o que o armazenamento usa do log do Fastify */
export interface StorageLogger {
  warn(message: string): void;
}
