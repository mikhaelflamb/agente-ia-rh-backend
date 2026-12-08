// Gasto diário com o Claude, em memória (fonte da verdade) e salvo pelo estado-runtime a cada mudança.
// O dia vira à meia-noite de Brasília.

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "AAAA-MM-DD" no fuso America/Sao_Paulo */
export function diaEmSaoPaulo(data: Date): string {
  return formatoDia.format(data);
}

/** Gasto salvo: o dia ("AAAA-MM-DD" em São Paulo) e o valor */
export interface GastoDoDia {
  dia: string;
  gastoUsd: number;
}

export class OrcamentoDiario {
  private dia: string;
  private gasto = 0;
  /** Avisado a cada mudança do gasto (o estado-runtime grava o snapshot) */
  aoMudar?: () => void;

  constructor(
    readonly limiteUsd: number,
    private readonly agora: () => Date = () => new Date(),
  ) {
    this.dia = diaEmSaoPaulo(this.agora());
  }

  private virarDia() {
    const hoje = diaEmSaoPaulo(this.agora());
    if (hoje !== this.dia) {
      this.dia = hoje;
      this.gasto = 0;
      this.aoMudar?.();
    }
  }

  gastoHojeUsd(): number {
    this.virarDia();
    return this.gasto;
  }

  esgotado(): boolean {
    return this.gastoHojeUsd() >= this.limiteUsd;
  }

  /** Zera o gasto do dia (usado nos testes) */
  zerar() {
    this.gasto = 0;
    this.aoMudar?.();
  }

  somar(usd: number) {
    this.virarDia();
    this.gasto += usd;
    this.aoMudar?.();
  }

  exportar(): GastoDoDia {
    this.virarDia();
    return { dia: this.dia, gastoUsd: this.gasto };
  }

  /** Restaura o gasto salvo; se for de outro dia (fuso de São Paulo), descarta. Devolve se restaurou. */
  restaurar(salvo: GastoDoDia): boolean {
    this.virarDia();
    if (salvo.dia !== this.dia) return false;
    this.gasto = salvo.gastoUsd;
    return true;
  }
}
