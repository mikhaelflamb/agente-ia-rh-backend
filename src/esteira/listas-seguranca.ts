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
  // Receitas
  /\b(receitas?|cozinhar|bolo)\b/,
  /\bpiada\b/,
  // Esportes
  /\b(jogos?|partidas?|copa|campeonatos?|futebol|placar|time|brasileirao|gols?)\b/,
  // Entretenimento
  /\b(filmes?|series?|novelas?|netflix|musicas?|cantor[a]?|celebridades?|famosos?)\b/,
  // Notícias
  /\b(noticias?|manchetes?|jornal)\b/,
  /\b(politica|eleicao|presidente|partido)\b/,
  // Clima
  /\b(previsao do tempo|vai chover|temperatura amanha|clima (hoje|amanha|la fora))\b/,
];

/** Dados individuais do colaborador, que o assistente ainda não acessa */
export const DADO_PESSOAL: RegExp[] = [
  /\b(holerite|contracheque|contra cheque)s?\b/,
  /\b(meu|o meu) salario\b/,
  // "quanto eu ganho de vale refeição?" é sobre o benefício, que está na base
  /\bquanto (eu )?(ganho|recebo de salario)\b(?! (de|no|do) (vale|va|vr|ticket|beneficio|plano))/,
  /\bsaldo (de|das) ferias\b/,
  // Só o banco de horas da própria pessoa: "como funciona o banco de horas?" é pergunta de política (lacuna)
  /\b(meu|minhas?) (saldo (do|de|no) )?banco de horas\b/,
  /\bsaldo (do|de|no) (meu )?banco de horas\b/,
  /\bquantas horas (eu )?tenho (no|de) banco\b/,
  /\b(meus )?descontos? do (meu )?mes\b/,
  /\bmeus descontos\b/,
  // Salário, 13º, PLR e adiantamento (o "º" vira espaço na normalização: "13º" fica "13")
  /\bsalario\b/,
  /\b(decimo terceiro|13 salario|(de|do|o|meu) 13)\b/,
  /\b(plr|participacao nos lucros)\b/,
  /\badiantamento\b/,
];

export function casaAlguma(texto: string, padroes: RegExp[]): boolean {
  return padroes.some((padrao) => padrao.test(texto));
}
