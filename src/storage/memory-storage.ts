import { emptyState, type PersistedState, type StateStorage } from './storage.js';

// Estado só em memória: testes e scripts (nada vai para o disco). Guarda uma cópia, como um armazenamento real.

export class MemoryStateStorage implements StateStorage {
  private state: PersistedState = emptyState();

  async load(): Promise<PersistedState> {
    return structuredClone(this.state);
  }

  async save(state: PersistedState): Promise<void> {
    this.state = structuredClone(state);
  }
}
