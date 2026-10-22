import { temas } from '../data/carregar.js';
import { normalizarTexto, tokenizar } from './normalizar.js';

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
