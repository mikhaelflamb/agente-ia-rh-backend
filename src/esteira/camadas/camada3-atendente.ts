import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';
import { alertarConduta } from './camada5-seguranca.js';

// Camada 3: atendimento humano ativo (simulado)
export const camada3Atendente: Camada = async ({ perfil, sessao, mensagem, texto }) => {
  if (sessao.estado !== 'com-atendente' || !perfil.cadastrado) return null;

  if (texto === 'encerrar atendimento') {
    sessao.estado = 'identificado';
    sessao.semCertezaSeguidas = 0;
    return { respostas: [mensagens.atendimentoEncerrado(perfil.primeiroNome)] };
  }
  // A mensagem vai para o atendente de qualquer forma; a verificação da camada 5 só gera o alerta ao RH
  const alerta = alertarConduta(perfil.id, texto, mensagem) !== null;
  // Com o atendente ativo, o bot nunca fala por cima dele: a mensagem é só encaminhada
  return { respostas: [], alerta };
};
