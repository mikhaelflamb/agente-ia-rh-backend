import { env } from '../env.js';

// Controle por perfil (no produto real, por telefone), só em memória: tentativas de confirmação,
// bloqueio e mensagens do último minuto. Abrir sessão nova ou reiniciar a conversa não zera nada disto.

export const MAX_TENTATIVAS = 3;
const JANELA_MS = 60 * 1000;

interface RegistroPerfil {
  /** Confirmações erradas acumuladas desde o último acerto ou bloqueio vencido */
  tentativasErradas: number;
  /** Horário (ms) até quando o perfil fica bloqueado */
  bloqueadoAte?: number;
  /** Horários das mensagens do último minuto */
  mensagensRecentes: number[];
}

const registros = new Map<string, RegistroPerfil>();

function registroDe(perfilId: string): RegistroPerfil {
  let registro = registros.get(perfilId);
  if (!registro) {
    registro = { tentativasErradas: 0, mensagensRecentes: [] };
    registros.set(perfilId, registro);
  }
  // Bloqueio vencido: as tentativas zeram
  if (registro.bloqueadoAte !== undefined && Date.now() >= registro.bloqueadoAte) {
    registro.bloqueadoAte = undefined;
    registro.tentativasErradas = 0;
  }
  return registro;
}

export function estaBloqueado(perfilId: string): boolean {
  return registroDe(perfilId).bloqueadoAte !== undefined;
}

/** Soma uma confirmação errada; na 3ª, bloqueia por BLOQUEIO_MINUTOS. Devolve as tentativas restantes. */
export function registrarTentativaErrada(perfilId: string): number {
  const registro = registroDe(perfilId);
  registro.tentativasErradas += 1;
  if (registro.tentativasErradas >= MAX_TENTATIVAS) {
    registro.bloqueadoAte = Date.now() + env.BLOQUEIO_MINUTOS * 60 * 1000;
  }
  return Math.max(0, MAX_TENTATIVAS - registro.tentativasErradas);
}

export function zerarTentativas(perfilId: string) {
  registroDe(perfilId).tentativasErradas = 0;
}

/** Libera o perfil (na demonstração, pela rota; no produto, pelo RH). Devolve se havia bloqueio. */
export function desbloquearPerfil(perfilId: string): boolean {
  const registro = registroDe(perfilId);
  const estavaBloqueado = registro.bloqueadoAte !== undefined;
  registro.bloqueadoAte = undefined;
  registro.tentativasErradas = 0;
  return estavaBloqueado;
}

/** Registra uma mensagem do perfil e devolve quantas ele mandou no último minuto, contando esta */
export function registrarMensagem(perfilId: string): number {
  const registro = registroDe(perfilId);
  const agora = Date.now();
  registro.mensagensRecentes = [...registro.mensagensRecentes.filter((t) => agora - t < JANELA_MS), agora];
  return registro.mensagensRecentes.length;
}

/** Apaga todos os registros (usado nos testes) */
export function limparControlePerfis() {
  registros.clear();
}
