import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';

// Camada 3: atendimento humano ativo (simulado)
export const camada3Atendente: Camada = async ({ perfil, sessao, texto }) => {
  if (sessao.estado !== 'com-atendente' || !perfil.cadastrado) return null;

  if (texto === 'encerrar atendimento') {
    sessao.estado = 'identificado';
    sessao.semCertezaSeguidas = 0;
    return { respostas: [mensagens.atendimentoEncerrado(perfil.primeiroNome)] };
  }
  return { respostas: [mensagens.encaminhadoAtendente] };
};
