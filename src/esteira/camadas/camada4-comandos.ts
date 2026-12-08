import type { Camada } from '../contexto.js';
import { mencionaTema, TEMA_DADO_PESSOAL } from '../conversa.js';
import { casaAlguma, DADO_PESSOAL } from '../listas-seguranca.js';
import { mensagens } from '../mensagens.js';
import { tokenizar } from '../normalizar.js';
import { apagarSessao } from '../sessoes.js';

const SAUDACAO = /^(oi+|ola|opa|e ai|bom dia|boa tarde|boa noite)( tudo bem| tudo bom)?$/;
// Cortesia, com ou sem saudação antes: "tudo bem?", "bom dia, tudo bem?", "como vai?"
const CORTESIA =
  /^((oi+|ola|opa|e ai|bom dia|boa tarde|boa noite) )*(tudo (bem|bom|certo|joia|tranquilo|ok)( com voce)?|como (vai|voce vai|vai voce)|como (voce )?(esta|ta))$/;
const AGRADECIMENTO = /^(muito )?(obrigad[oa]|valeu|vlw|brigad[oa])( (mesmo|demais|viu))?$/;
const PEDIDO_HUMANO =
  /\b(atendente|humano|falar com (alguem|uma pessoa|pessoa)|pessoa de verdade|pessoa real)\b/;

// Condução da conversa: a pessoa avisa que vai perguntar, mas ainda não disse o quê
const PEDIDO_PARA_PERGUNTAR = new RegExp(
  [
    /\b(posso|poderia|da pra|queria|quero|gostaria de) (te |lhe )?perguntar( (uma|outra|mais uma) coisa)?\b/,
    /\b(posso|poderia|da pra|queria|quero|gostaria de) (te |lhe )?(fazer|tirar) (uma|outra|mais uma) (pergunta|duvida)\b/,
    /\b(posso|poderia|da pra|queria|quero|gostaria de|vou) (te |lhe )?(fazer|tirar|mandar)\b/,
    /\b(tenho|tem) (mais )?(uma|outra|mais uma) (duvida|pergunta|questao|coisa)\b/,
    /\b(tenho|tem) (algumas|alguns|umas|uns|duas|tres|varias|mais) (duvidas|perguntas|questoes|coisas)\b/,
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
const ehCortesia = (texto: string) => CORTESIA.test(texto);
const ehAgradecimento = (texto: string) => AGRADECIMENTO.test(texto);
const ehCiente = (texto: string) => CIENTE.test(texto);

// Palavras que podem sobrar em volta do pedido sem indicar um assunto
const COMPLEMENTOS = new Set(['por', 'favor', 'pf', 'pfv', 'rapidinho', 'ola', 'oi', 'so', 'agora', 'aqui', 'sim']);

// "Posso te perguntar algumas coisas importantes?": quantidade, o que vai perguntar e adjetivos, sem assunto
const QUANTIDADES = new Set(['algumas', 'alguns', 'umas', 'uns', 'duas', 'dois', 'tres', 'varias', 'varios', 'poucas', 'mais']);
const OBJETOS = new Set([
  'coisa', 'coisas', 'coisinha', 'coisinhas', 'duvida', 'duvidas', 'duvidinha', 'pergunta', 'perguntas',
  'perguntinha', 'questao', 'questoes', 'assunto', 'assuntos',
]);
const ADJETIVOS = new Set([
  'importante', 'importantes', 'rapida', 'rapidas', 'rapidinha', 'rapidinhas', 'simples', 'urgente', 'urgentes',
  'pessoal', 'pessoais', 'basica', 'basicas', 'pequena', 'pequenas', 'breve', 'breves',
]);

/** Pedido para perguntar sem tema: "posso perguntar sobre o vale?" segue para a busca */
function ehPedidoParaPerguntar(texto: string): boolean {
  if (!texto.match(PEDIDO_PARA_PERGUNTAR)) return false;
  const resto = tokenizar(texto.replace(PEDIDO_PARA_PERGUNTAR, ' '));
  return resto.every(
    (token) => COMPLEMENTOS.has(token) || QUANTIDADES.has(token) || OBJETOS.has(token) || ADJETIVOS.has(token),
  );
}

/** Saudação, agradecimento ou condução da conversa: não é uma dúvida */
export function ehMensagemPadrao(texto: string): boolean {
  return ehSaudacao(texto) || ehCortesia(texto) || ehAgradecimento(texto) || ehCiente(texto) || ehPedidoParaPerguntar(texto);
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
  // Cortesia antes da saudação: "oi, tudo bem?" recebe "Tudo ótimo"
  if (ehCortesia(texto)) return { respostas: [mensagens.cortesia(nome)] };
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
  // Regra explícita, antes das camadas 6 e 7: a única exceção é a pergunta citar um tema da base
  // ("o vale é descontado no contracheque?", "quanto desconta o plano do salário?"). Não usa similaridade:
  // no híbrido, "qual o valor do meu salário?" tinha score máximo no item do valor do vale e recebia a resposta errada.
  if (casaAlguma(texto, DADO_PESSOAL) && !mencionaTema(texto)) {
    return { respostas: [mensagens.dadoPessoal(nome)], tema: TEMA_DADO_PESSOAL };
  }
  return null;
};
