// Gasto diário com o Claude, em memória (fonte da verdade) e salvo pelo RuntimeState a cada mudança.
// O dia vira à meia-noite de Brasília.

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "AAAA-MM-DD" no fuso America/Sao_Paulo */
export function dayInSaoPaulo(date: Date): string {
  return dayFormat.format(date);
}

/** Gasto salvo: o dia ("AAAA-MM-DD" em São Paulo) e o valor */
export interface DailySpend {
  dia: string;
  gastoUsd: number;
}

export class DailyBudget {
  private day: string;
  private spent = 0;
  /** Avisado a cada mudança do gasto (o RuntimeState grava o snapshot) */
  onChange?: () => void;

  constructor(
    readonly limitUsd: number,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.day = dayInSaoPaulo(this.now());
  }

  private rollOverDay() {
    const today = dayInSaoPaulo(this.now());
    if (today !== this.day) {
      this.day = today;
      this.spent = 0;
      this.onChange?.();
    }
  }

  spentTodayUsd(): number {
    this.rollOverDay();
    return this.spent;
  }

  isExhausted(): boolean {
    return this.spentTodayUsd() >= this.limitUsd;
  }

  /** Zera o gasto do dia (usado nos testes) */
  reset() {
    this.spent = 0;
    this.onChange?.();
  }

  add(usd: number) {
    this.rollOverDay();
    this.spent += usd;
    this.onChange?.();
  }

  snapshot(): DailySpend {
    this.rollOverDay();
    return { dia: this.day, gastoUsd: this.spent };
  }

  /** Restaura o gasto salvo; se for de outro dia (fuso de São Paulo), descarta. Devolve se restaurou. */
  restore(saved: DailySpend): boolean {
    this.rollOverDay();
    if (saved.dia !== this.day) return false;
    this.spent = saved.gastoUsd;
    return true;
  }
}
