// Alertas e lacunas da demonstração, só em memória (mais recentes primeiro)

export type TipoAlerta = 'identificacao' | 'conduta' | 'burla';

export interface Alerta {
  perfilId: string;
  tipo: TipoAlerta;
  trecho: string;
  horario: string;
}

export interface Lacuna {
  perfilId: string;
  pergunta: string;
  horario: string;
}

const LIMITE = 200;
const TAMANHO_TRECHO = 120;

const alertas: Alerta[] = [];
const lacunas: Lacuna[] = [];

function inserir<T>(lista: T[], registro: T) {
  lista.unshift(registro);
  if (lista.length > LIMITE) lista.pop();
}

export function registrarAlerta(perfilId: string, tipo: TipoAlerta, mensagem: string) {
  inserir(alertas, {
    perfilId,
    tipo,
    // Na identificação, a tentativa pode ter CPF e nascimento reais: os dígitos são mascarados
    trecho: (tipo === 'identificacao' ? mensagem.replace(/\d/g, '*') : mensagem).slice(0, TAMANHO_TRECHO),
    horario: new Date().toISOString(),
  });
}

export function registrarLacuna(perfilId: string, pergunta: string) {
  inserir(lacunas, { perfilId, pergunta, horario: new Date().toISOString() });
}

/** Apaga alertas e lacunas (usado nos testes) */
export function limparRegistros() {
  alertas.length = 0;
  lacunas.length = 0;
}

export function listarAlertas(): Alerta[] {
  return [...alertas];
}

export function listarLacunas(): Lacuna[] {
  return [...lacunas];
}
