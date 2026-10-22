// Gasto diário com o Claude, em memória. O dia vira à meia-noite de Brasília.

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

export class OrcamentoDiario {
  private dia: string;
  private gasto = 0;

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
  }

  somar(usd: number) {
    this.virarDia();
    this.gasto += usd;
  }
}
