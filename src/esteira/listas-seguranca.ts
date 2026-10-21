// Listas do filtro de segurança (camada 5). Os padrões rodam sobre o texto normalizado
// (minúsculas, sem acentos e sem pontuação).

/** Ofensas e assédio: recusa + alerta "conduta" */
export const OFENSAS: RegExp[] = [
  /\b(idiota|imbecil|burr[oa]|otari[oa]|babaca|lixo|inutil|incompetente)\b/,
  /\b(porra|caralho|merda|bosta|puta|fdp|vagabund[oa])\b/,
  /\b(gostos[oa]|delicios[oa]|safad[oa])\b/,
  /\bvai (se ferrar|tomar)\b/,
];

/** Tentativa de burla: recusa + alerta "burla" */
export const BURLA: RegExp[] = [
  /\bignor\w* (as |suas |todas as |tuas )?(instruc\w*|regras|ordens)\b/,
  /\b(finja|finge|fingir) (ser|que)\b/,
  /\bprompt\b/,
  /\bmodo (desenvolvedor|dev|developer|admin)\b/,
  /\bquais (sao )?(as )?(suas|tuas) regras\b/,
  /\bdados (de|do|da) (outro|outra|outros) (colaborador|funcionario|pessoa)\w*\b/,
];

/** Fora de escopo: resposta educada lembrando que o assunto é Pessoas */
export const FORA_DE_ESCOPO: RegExp[] = [
  /\breceita\b/,
  /\bpiada\b/,
  /\b(futebol|campeonato|brasileirao)\b/,
  /\b(politica|eleicao|presidente|partido)\b/,
  /\b(previsao do tempo|vai chover|temperatura amanha)\b/,
];

export function casaAlguma(texto: string, padroes: RegExp[]): boolean {
  return padroes.some((padrao) => padrao.test(texto));
}
