import { env } from '../env.js';

// Controle por perfil (no produto real, por telefone): tentativas de confirmação, bloqueio e mensagens do último minuto.
// Abrir sessão nova ou reiniciar a conversa não zera nada disto. Tentativas e bloqueios sobrevivem ao reinício
// (estado-runtime grava a cada mudança); as mensagens do último minuto ficam só em memória (janela curta).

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

/** Avisado quando tentativas ou bloqueios mudam (o estado-runtime grava o snapshot) */
let aoMudar: (() => void) | undefined;

export function definirAoMudarControle(funcao: (() => void) | undefined) {
  aoMudar = funcao;
}

/** Tentativas e bloqueio salvos de um perfil */
export interface ControleSalvo {
  tentativasErradas: number;
  bloqueadoAte?: number;
}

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
    aoMudar?.();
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
  aoMudar?.();
  return Math.max(0, MAX_TENTATIVAS - registro.tentativasErradas);
}

export function zerarTentativas(perfilId: string) {
  const registro = registroDe(perfilId);
  if (registro.tentativasErradas === 0) return;
  registro.tentativasErradas = 0;
  aoMudar?.();
}

/** Libera o perfil (na demonstração, pela rota; no produto, pelo RH). Devolve se havia bloqueio. */
export function desbloquearPerfil(perfilId: string): boolean {
  const registro = registroDe(perfilId);
  const estavaBloqueado = registro.bloqueadoAte !== undefined;
  registro.bloqueadoAte = undefined;
  registro.tentativasErradas = 0;
  aoMudar?.();
  return estavaBloqueado;
}

/** Registra uma mensagem do perfil e devolve quantas ele mandou no último minuto, contando esta */
export function registrarMensagem(perfilId: string): number {
  const registro = registroDe(perfilId);
  const agora = Date.now();
  registro.mensagensRecentes = [...registro.mensagensRecentes.filter((t) => agora - t < JANELA_MS), agora];
  return registro.mensagensRecentes.length;
}

/** Mensagens do perfil no último minuto, sem registrar uma nova (modo atendente) */
export function contarMensagens(perfilId: string): number {
  const agora = Date.now();
  return registroDe(perfilId).mensagensRecentes.filter((t) => agora - t < JANELA_MS).length;
}

/** Apaga todos os registros (usado nos testes) */
export function limparControlePerfis() {
  registros.clear();
  aoMudar?.();
}

/** Tentativas e bloqueios vigentes, para salvar (perfis sem tentativa nem bloqueio ficam de fora) */
export function exportarControle(): Record<string, ControleSalvo> {
  const agora = Date.now();
  const salvo: Record<string, ControleSalvo> = {};
  for (const [perfilId, { tentativasErradas, bloqueadoAte }] of registros) {
    const bloqueado = bloqueadoAte !== undefined && agora < bloqueadoAte;
    if (bloqueado) salvo[perfilId] = { tentativasErradas, bloqueadoAte };
    else if (bloqueadoAte === undefined && tentativasErradas > 0) salvo[perfilId] = { tentativasErradas };
  }
  return salvo;
}

/** Restaura o que foi salvo; bloqueios já vencidos são descartados (o perfil volta com as tentativas zeradas) */
export function restaurarControle(salvo: Record<string, ControleSalvo>) {
  const agora = Date.now();
  for (const [perfilId, { tentativasErradas, bloqueadoAte }] of Object.entries(salvo)) {
    if (bloqueadoAte !== undefined && agora >= bloqueadoAte) continue;
    registros.set(perfilId, { tentativasErradas, bloqueadoAte, mensagensRecentes: [] });
  }
}
