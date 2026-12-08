// Mascara CPF, telefone e datas no texto do colaborador antes do log, das lacunas e do Claude.
// Valores em reais ("R$ 600", "R$ 1.500,00"), dias, horas e frações ("1/3 de férias") ficam como estão.

/** Números logo depois da palavra CPF: "cpf 456", "CPF: 123.456", "cpf começa com 456" */
const CPF_APOS_PALAVRA = /(\bcpf\b[^\d\n]{0,12})\d(?:[\d.-]*\d)?/gi;

/** CPF completo com pontuação: 123.456.789-09, 123.456.78909, 123456789-09 */
const CPF_COMPLETO = /(?<!\d)(?:\d{3}\.\d{3}\.\d{3}-?\d{2}|\d{9}-\d{2})(?!\d)/g;

/** Data com ano (dd/mm/aaaa, dd-mm-aaaa, dd.mm.aaaa) ou dd/mm e dd/mm/aa; dia e mês com dois dígitos */
const DATA_COM_ANO = /(?<![\d/.-])(?:0[1-9]|[12]\d|3[01])([/.-])(?:0[1-9]|1[0-2])\1\d{4}(?![\d/])/g;
const DATA_CURTA = /(?<![\d/])(?:0[1-9]|[12]\d|3[01])\/(?:0[1-9]|1[0-2])(?:\/\d{2})?(?![\d/])/g;

/**
 * Telefone: +55 e DDD opcionais, 8 ou 9 dígitos (o 9 pode vir separado). 11 dígitos sem pontuação
 * também viram telefone (pode ser CPF, mas sai mascarado igual). Intervalos de anos ("2024-2025") não.
 */
const TELEFONE =
  /(?<![\w$]|R\$\s?)(?!(?:19|20)\d{2}[\s.-](?:19|20)\d{2}(?!\d))(?:\+?55[\s-]?)?(?:\(?\d{2}\)?[\s-]?)?(?:9\s)?\d{4,5}[\s.-]?\d{4}(?!\d)/g;

/** CPF parcial com a pontuação do CPF: 123.456 ou 123.456.789 (não depois de "R$" nem antes de centavos) */
const CPF_PARCIAL = /(?<![\d.,]|R\$\s?)\d{3}\.\d{3}(?:\.\d{3})?(?![\d,]|\s*reais)/g;

export function mascararDadosPessoais(texto: string): string {
  return texto
    .replace(CPF_APOS_PALAVRA, '$1[CPF]')
    .replace(CPF_COMPLETO, '[CPF]')
    .replace(DATA_COM_ANO, '[DATA]')
    .replace(DATA_CURTA, '[DATA]')
    .replace(TELEFONE, '[TELEFONE]')
    .replace(CPF_PARCIAL, '[CPF]');
}
