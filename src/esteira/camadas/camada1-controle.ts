import { env } from '../../env.js';
import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';

export const TAMANHO_MAXIMO = 500;

// Camada 1: recepção e controle.
// Com o atendente ativo, o bot nunca responde: toda mensagem segue para a camada 3, mesmo vazia, longa ou acima do limite.
export const camada1Controle: Camada = async ({ sessao, mensagem, mensagensNoMinuto }) => {
  if (sessao.estado === 'com-atendente') return null;
  if (mensagem.trim() === '') return { respostas: [mensagens.mensagemVazia] };
  if (mensagem.length > TAMANHO_MAXIMO) return { respostas: [mensagens.mensagemLonga] };
  if (mensagensNoMinuto > env.LIMITE_POR_MINUTO) {
    return { respostas: [mensagens.excessoMensagens] };
  }
  return null;
};
