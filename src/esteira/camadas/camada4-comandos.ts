import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';
import { apagarSessao } from '../sessoes.js';

const SAUDACAO = /^(oi+|ola|opa|e ai|bom dia|boa tarde|boa noite)( tudo bem| tudo bom)?$/;
const AGRADECIMENTO = /^(muito )?(obrigad[oa]|valeu|vlw|brigad[oa])( (mesmo|demais|viu))?$/;
const PEDIDO_HUMANO =
  /\b(atendente|humano|falar com (alguem|uma pessoa|pessoa)|pessoa de verdade|pessoa real)\b/;

const ehSaudacao = (texto: string) => SAUDACAO.test(texto);
const ehAgradecimento = (texto: string) => AGRADECIMENTO.test(texto);

/** Saudação ou agradecimento puro: não é uma dúvida */
export function ehMensagemPadrao(texto: string): boolean {
  return ehSaudacao(texto) || ehAgradecimento(texto);
}

// Camada 4: comandos e mensagens padrão
export const camada4Comandos: Camada = async ({ perfil, sessao, texto }) => {
  if (!perfil.cadastrado) return null;
  const nome = perfil.primeiroNome;

  if (texto === 'sair') {
    apagarSessao(sessao.id);
    sessao.estado = 'aguardando-confirmacao';
    return { respostas: [mensagens.sair(nome)] };
  }
  if (ehSaudacao(texto)) return { respostas: [mensagens.saudacao(nome)] };
  if (ehAgradecimento(texto)) return { respostas: [mensagens.agradecimento(nome)] };
  if (PEDIDO_HUMANO.test(texto)) {
    sessao.estado = 'com-atendente';
    sessao.semCertezaSeguidas = 0;
    return { respostas: [mensagens.transbordo(nome)], transbordo: true };
  }
  return null;
};
