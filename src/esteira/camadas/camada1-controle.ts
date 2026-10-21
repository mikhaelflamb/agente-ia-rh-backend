import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';

export const TAMANHO_MAXIMO = 500;
export const MENSAGENS_POR_MINUTO = 10;

// Camada 1: recepção e controle
export const camada1Controle: Camada = async ({ mensagem, sessao }) => {
  if (mensagem.trim() === '') return { respostas: [mensagens.mensagemVazia] };
  if (mensagem.length > TAMANHO_MAXIMO) return { respostas: [mensagens.mensagemLonga] };
  if (sessao.mensagensRecentes.length > MENSAGENS_POR_MINUTO) {
    return { respostas: [mensagens.excessoMensagens] };
  }
  return null;
};
