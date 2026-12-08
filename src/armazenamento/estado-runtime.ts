import { exportarControle, definirAoMudarControle, restaurarControle } from '../esteira/controle-perfil.js';
import type { OrcamentoDiario } from '../esteira/orcamento.js';
import type { ArmazenamentoEstado, EstadoPersistido, RegistroArmazenamento } from './armazenamento.js';

// Liga o armazenamento ao orçamento e ao controle por perfil: restaura ao subir e grava a cada mudança.
// As gravações vão numa fila de uma por vez; mudanças durante uma gravação viram uma só, com o estado mais recente.
// Falha ao gravar não derruba a API: só o aviso no log (a memória continua valendo).

export class EstadoRuntime {
  private gravando: Promise<void> = Promise.resolve();
  private pendente = false;

  constructor(
    private readonly armazenamento: ArmazenamentoEstado,
    private readonly orcamento: OrcamentoDiario,
    private readonly registro: RegistroArmazenamento = console,
  ) {}

  /** Restaura o estado salvo (gasto de outro dia e bloqueios vencidos são descartados) e passa a gravar as mudanças */
  async carregar() {
    const estado = await this.armazenamento.carregar();
    if (estado.orcamento) this.orcamento.restaurar(estado.orcamento);
    restaurarControle(estado.perfis);
    this.orcamento.aoMudar = () => this.agendar();
    definirAoMudarControle(() => this.agendar());
  }

  snapshot(): EstadoPersistido {
    return { orcamento: this.orcamento.exportar(), perfis: exportarControle() };
  }

  private agendar() {
    if (this.pendente) return;
    this.pendente = true;
    this.gravando = this.gravando.then(async () => {
      this.pendente = false;
      try {
        await this.armazenamento.salvar(this.snapshot());
      } catch (erro) {
        this.registro.warn(`[estado] falha ao gravar o estado (${String(erro)}); segue em memória`);
      }
    });
  }

  /** Espera a última gravação (encerramento do servidor e testes) */
  aguardarGravacoes(): Promise<void> {
    return this.gravando;
  }

  /** Para de gravar (fecha o app; nos testes, simula o processo que caiu) */
  desligar() {
    this.orcamento.aoMudar = undefined;
    definirAoMudarControle(undefined);
  }
}
