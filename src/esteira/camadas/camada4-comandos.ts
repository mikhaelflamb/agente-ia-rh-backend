import type { Camada } from '../contexto.js';
import { TEMA_DADO_PESSOAL } from '../conversa.js';
import { casaAlguma, DADO_PESSOAL } from '../listas-seguranca.js';
import { mensagens } from '../mensagens.js';
import { tokenizar } from '../normalizar.js';
import { apagarSessao } from '../sessoes.js';

const SAUDACAO = /^(oi+|ola|opa|e ai|bom dia|boa tarde|boa noite)( tudo bem| tudo bom)?$/;
const AGRADECIMENTO = /^(muito )?(obrigad[oa]|valeu|vlw|brigad[oa])( (mesmo|demais|viu))?$/;
const PEDIDO_HUMANO =
  /\b(atendente|humano|falar com (alguem|uma pessoa|pessoa)|pessoa de verdade|pessoa real)\b/;

// Condução da conversa: a pessoa avisa que vai perguntar, mas ainda não disse o quê
const PEDIDO_PARA_PERGUNTAR = new RegExp(
  [
    /\b(posso|poderia|da pra|queria|quero|gostaria de) (te |lhe )?perguntar( (uma|outra|mais uma) coisa)?\b/,
    /\b(posso|poderia|da pra|queria|quero|gostaria de) (te |lhe )?(fazer|tirar) (uma|outra|mais uma) (pergunta|duvida)\b/,
    /\b(tenho|tem) (mais )?(uma|outra|mais uma) (duvida|pergunta|questao|coisa)\b/,
    /\b(so )?(outra|mais uma) (duvida|pergunta|questao|coisa)\b/,
    /\b(pode|poderia|consegue|conseguiria|queria que|gostaria que) (voce )?me ajud(ar|asse|e)\b/,
    /\bme ajud(a|e|ar|asse)\b/,
    /\bpreciso de (uma )?ajuda\b/,
    /^e agora$/,
  ]
    .map((padrao) => padrao.source)
    .join('|'),
  'g',
);
const CIENTE =
  /^((entendi|entendido|ok|okay|certo|beleza|blz|ta bom|ta certo|show|perfeito|combinado|entao ta|tudo certo)( |$))+$/;

const ehSaudacao = (texto: string) => SAUDACAO.test(texto);
const ehAgradecimento = (texto: string) => AGRADECIMENTO.test(texto);
const ehCiente = (texto: string) => CIENTE.test(texto);

// Palavras que podem sobrar em volta do pedido sem indicar um assunto
const COMPLEMENTOS = new Set(['por', 'favor', 'pf', 'pfv', 'rapidinho', 'ola', 'oi', 'so', 'agora', 'aqui', 'sim']);

/** Pedido para perguntar sem tema: "posso perguntar sobre o vale?" segue para a busca */
function ehPedidoParaPerguntar(texto: string): boolean {
  if (!texto.match(PEDIDO_PARA_PERGUNTAR)) return false;
  const resto = tokenizar(texto.replace(PEDIDO_PARA_PERGUNTAR, ' '));
  return resto.every((token) => COMPLEMENTOS.has(token));
}

/** Saudação, agradecimento ou condução da conversa: não é uma dúvida */
export function ehMensagemPadrao(texto: string): boolean {
  return ehSaudacao(texto) || ehAgradecimento(texto) || ehCiente(texto) || ehPedidoParaPerguntar(texto);
}

// Camada 4: comandos e mensagens padrão
export const camada4Comandos: Camada = async ({ perfil, sessao, texto, ranking, limiares }) => {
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
  if (ehCiente(texto)) return { respostas: [mensagens.ciente] };
  if (ehPedidoParaPerguntar(texto)) return { respostas: [mensagens.convidarDuvida(nome)] };
  // Não vira lacuna nem conta para o transbordo: a resposta é sempre a mesma.
  // Se a base tem um item forte para a pergunta ("o vale é descontado no contracheque?"), ela vence.
  // Usa a similaridade, não a regra da camada 6: no híbrido, a camada 6 é mais conservadora e não pode empurrar
  // perguntas da base ("quanto eu ganho de vale refeição?") para a mensagem de dado pessoal.
  const melhor = (await ranking())[0];
  if (casaAlguma(texto, DADO_PESSOAL) && (melhor?.similaridade ?? 0) < limiares.aprovada) {
    return { respostas: [mensagens.dadoPessoal(nome)], tema: TEMA_DADO_PESSOAL };
  }
  return null;
};
