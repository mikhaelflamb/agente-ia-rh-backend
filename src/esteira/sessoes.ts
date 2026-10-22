import { randomUUID } from 'node:crypto';
import type { ItemBase } from '../dominio/tipos.js';

// Sessões do simulador, só em memória

export type EstadoSessao = 'aguardando-confirmacao' | 'identificado' | 'bloqueado' | 'com-atendente';

export interface Troca {
  pergunta: string;
  respostas: string[];
}

/** Mensagem do atendente humano (simulado na demonstração) */
export interface MensagemAtendente {
  autor: 'atendente';
  texto: string;
  horario: string;
}

export interface Sessao {
  id: string;
  perfilId: string;
  estado: EstadoSessao;
  tentativasConfirmacao: number;
  semCertezaSeguidas: number;
  /** Últimas 10 trocas */
  historico: Troca[];
  criadaEm: Date;
  ultimoUso: Date;
  /** Já pediu a confirmação de identidade */
  confirmacaoPedida: boolean;
  /** Dúvida enviada antes da identificação, respondida logo depois dela */
  perguntaPendente?: string;
  /** Horários das mensagens do último minuto (controle de excesso) */
  mensagensRecentes: number[];
  /** Respostas do atendente durante o transbordo */
  mensagensAtendente: MensagemAtendente[];
  /** Já avisou que a mensagem foi encaminhada (ou o atendente já respondeu) neste transbordo */
  avisoEncaminhamentoDado?: boolean;
  /** Tema e itens da última resposta resolvida nas camadas 6 ou 7, para entender continuações */
  ultimaResposta?: { tema: string; itensUsados: ItemBase[]; confianca: number };
}

const EXPIRACAO_MS = 2 * 60 * 60 * 1000;
const MAX_HISTORICO = 10;

const sessoes = new Map<string, Sessao>();

function limparExpiradas(agora: number) {
  for (const [id, sessao] of sessoes) {
    if (agora - sessao.ultimoUso.getTime() > EXPIRACAO_MS) sessoes.delete(id);
  }
}

/** Devolve a sessão existente do perfil ou cria uma nova */
export function obterOuCriarSessao(perfilId: string, sessaoId?: string): Sessao {
  const agora = new Date();
  limparExpiradas(agora.getTime());

  const existente = sessaoId ? sessoes.get(sessaoId) : undefined;
  if (existente && existente.perfilId === perfilId) {
    existente.ultimoUso = agora;
    return existente;
  }

  const nova: Sessao = {
    id: randomUUID(),
    perfilId,
    estado: 'aguardando-confirmacao',
    tentativasConfirmacao: 0,
    semCertezaSeguidas: 0,
    historico: [],
    criadaEm: agora,
    ultimoUso: agora,
    confirmacaoPedida: false,
    mensagensRecentes: [],
    mensagensAtendente: [],
  };
  sessoes.set(nova.id, nova);
  return nova;
}

export function registrarTroca(sessao: Sessao, troca: Troca) {
  sessao.historico.push(troca);
  if (sessao.historico.length > MAX_HISTORICO) sessao.historico.shift();
}

export function apagarSessao(sessaoId: string): boolean {
  return sessoes.delete(sessaoId);
}

/** Apaga todas as sessões (usado nos testes) */
export function limparSessoes() {
  sessoes.clear();
}

export function obterSessao(sessaoId: string): Sessao | undefined {
  return sessoes.get(sessaoId);
}
