import { temas } from '../data/carregar.js';
import { ASSUNTOS_PESSOAS, casaAlguma } from './listas-seguranca.js';
import { normalizarTexto, pareceConteudo, tokenizar } from './normalizar.js';

// Sinais do contexto da conversa, usados pelas camadas 6 e 7. Recebem o texto normalizado.

/** Tema das respostas que só conduzem a conversa: não geram lacuna nem contam para o transbordo */
export const TEMA_CONDUCAO = 'conducao';
export const TEMA_FORA_DE_ESCOPO = 'fora-de-escopo';
export const TEMA_DADO_PESSOAL = 'dado-pessoal';

/** Temas que não geram lacuna e não contam para o transbordo */
export const TEMAS_SEM_LACUNA = new Set([TEMA_CONDUCAO, TEMA_FORA_DE_ESCOPO, TEMA_DADO_PESSOAL]);

const MAX_PALAVRAS_CURTA = 4;

// Dados do próprio colaborador: a resposta aprovada precisa ser aplicada ao caso dele
const CASO_ESPECIFICO =
  /\d|\b(no meu caso|meu caso|minha situacao|eu entrei|entrei|fui admitid[oa]|quanto eu|eu (recebo|receberia|vou receber))\b/;

export const CONTINUACAO =
  /\b(nesse caso|neste caso|como (eu )?(falei|disse)|e se|e quanto|isso|disso|nisso|entao|dai)\b/;

const CONDUCAO = /\b(duvida|pergunta|questao|entendi|ok|certo|beleza)\b/;

/** Até 4 palavras significativas */
export function ehCurta(texto: string): boolean {
  return tokenizar(texto).length <= MAX_PALAVRAS_CURTA;
}

export function ehCasoEspecifico(texto: string): boolean {
  return CASO_ESPECIFICO.test(texto);
}

/** "Nesse caso", "como falei", "e se"... ou mensagem curta, sem tema próprio */
export function pareceContinuacao(texto: string): boolean {
  return CONTINUACAO.test(texto) || ehCurta(texto);
}

/** Só anuncia uma nova dúvida ou comenta ("queria tirar outra dúvida", "entendi") */
export function ehConducao(texto: string): boolean {
  return ehCurta(texto) && CONDUCAO.test(texto);
}

const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Tira a saudação do começo da resposta ("Oi", "Olá", "Oi, Bruno!", "Olá Bruno,") e põe a primeira letra
 * do que sobra em maiúscula. Usada na camada 7 quando a conversa já começou.
 */
export function removerSaudacaoInicial(texto: string, nome?: string): string {
  const comNome = nome ? `(?:,?\\s*${escaparRegex(nome)})?` : '';
  const saudacao = new RegExp(`^\\s*(?:oi+|ol[áa]|e a[íi]|bom dia|boa tarde|boa noite)(?!\\p{L})${comNome}\\s*[!,.]*\\s*`, 'iu');
  const sem = texto.replace(saudacao, '');
  if (sem === texto || sem.trim() === '') return texto;
  return sem.charAt(0).toUpperCase() + sem.slice(1);
}

// Termos de cada tema (temas.json), normalizados uma vez
const termosPorTema = new Map(
  temas.map((tema) => [tema.nome, (tema.termos ?? []).map((termo) => normalizarTexto(termo))] as const),
);

/**
 * A pergunta cita o tema? Com nomeTema, só os termos daquele tema; sem ele, de qualquer tema da base.
 * Tema sem termos cadastrados não trava (devolve true).
 */
export function mencionaTema(texto: string, nomeTema?: string): boolean {
  const termos = nomeTema ? termosPorTema.get(nomeTema) : [...termosPorTema.values()].flat();
  if (!termos || (nomeTema && termos.length === 0)) return true;
  const comEspacos = ` ${texto} `;
  return termos.some((termo) => comEspacos.includes(` ${termo} `));
}

// Termos que descrevem um atributo de qualquer benefício ("a operadora do vale", "o cartão do plano"):
// não contam para dizer que a pergunta cita mais de um tema
const TERMOS_GENERICOS = new Set(['beneficio', 'cartao', 'operadora', 'seguradora']);

/** Temas da base (com termos cadastrados) que a pergunta cita; com semGenericos, só pelos termos próprios do tema */
export function temasMencionados(texto: string, semGenericos = false): string[] {
  const comEspacos = ` ${texto} `;
  return [...termosPorTema]
    .filter(([, termos]) =>
      termos.some((termo) => !(semGenericos && TERMOS_GENERICOS.has(termo)) && comEspacos.includes(` ${termo} `)),
    )
    .map(([nome]) => nome);
}

const PEDIDO_DE_CONTA = /\b(soma|somad[oa]s?|somar|total|junt[oa]s?|mais|diferenca)\b/;

/** Pergunta com 2 ou mais temas ou que pede conta/comparação: nunca recebe resposta pronta */
export function ehPerguntaComposta(texto: string): boolean {
  return temasMencionados(texto, true).length >= 2 || PEDIDO_DE_CONTA.test(texto);
}

/**
 * Assunto de Pessoas reconhecido que não tem conteúdo na base (bônus, feriado, vale transporte...).
 * O termo do assunto sai antes de procurar o tema: "vale transporte" não conta como o tema do vale alimentação.
 */
export function ehAssuntoSemConteudo(texto: string): boolean {
  if (!casaAlguma(texto, ASSUNTOS_PESSOAS)) return false;
  const semAssunto = ASSUNTOS_PESSOAS.reduce((resto, padrao) => resto.replace(new RegExp(padrao.source, 'g'), ' '), texto);
  return temasMencionados(semAssunto).length === 0;
}

/** A mensagem tem um sentido identificável: pergunta de conteúdo, tema da base ou assunto de Pessoas */
export function temSentido(mensagem: string, texto: string): boolean {
  return pareceConteudo(mensagem) || temasMencionados(texto).length > 0 || casaAlguma(texto, ASSUNTOS_PESSOAS);
}

const LISTA_BENEFICIOS =
  /\b((quais|que) (sao )?(os )?(meus )?beneficios|meus beneficios|(lista|relacao) (de|dos) (meus )?beneficios|o que (eu )?recebo da empresa|beneficios (que )?eu tenho)\b/;

/** "Quais benefícios eu tenho?" e variações, sem citar um tema específico */
export function ehListaBeneficios(texto: string): boolean {
  if (!LISTA_BENEFICIOS.test(texto)) return false;
  return temasMencionados(texto.replace(/\bbeneficios?\b/g, ' ')).length === 0;
}
