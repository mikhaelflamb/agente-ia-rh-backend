import { estadoVazio, type ArmazenamentoEstado, type EstadoPersistido } from './armazenamento.js';

// Estado só em memória: testes e scripts (nada vai para o disco). Guarda uma cópia, como um armazenamento real.

export class ArmazenamentoMemoria implements ArmazenamentoEstado {
  private estado: EstadoPersistido = estadoVazio();

  async carregar(): Promise<EstadoPersistido> {
    return structuredClone(this.estado);
  }

  async salvar(estado: EstadoPersistido): Promise<void> {
    this.estado = structuredClone(estado);
  }
}
