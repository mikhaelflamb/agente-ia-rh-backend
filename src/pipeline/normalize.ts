// Normalização de texto usada pela busca e pelos filtros da esteira

const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas',
  'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas',
  'por', 'para', 'pra', 'pro', 'com', 'ao', 'aos', 'e', 'ou', 'que', 'se',
  'qual', 'quais', 'como', 'eu', 'me', 'mim', 'meu', 'minha', 'meus', 'minhas',
  'voce', 'vc', 'ele', 'ela', 'isso', 'esse', 'essa', 'este', 'esta', 'ta',
  'e', 'eh', 'sou', 'ser', 'tem', 'tenho', 'vou', 'vai', 'ja', 'mais', 'muito',
  'sobre', 'ai', 'la', 'ne', 'entao', 'gente', 'algum', 'alguma',
]);

/** Minúsculas, sem acentos, sem pontuação e com espaços simples */
export function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Tokens normalizados, sem stopwords */
export function tokenizar(texto: string): string[] {
  return normalizarTexto(texto)
    .split(' ')
    .filter((token) => token !== '' && !STOPWORDS.has(token));
}

/** Pergunta de conteúdo: pelo menos 3 palavras significativas depois das stopwords */
export function pareceConteudo(texto: string): boolean {
  return tokenizar(texto).length >= 3;
}
