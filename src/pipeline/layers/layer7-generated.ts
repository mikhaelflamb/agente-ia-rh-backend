import { itens as todosItens, temas } from '../../data/loader.js';
import { itensParaPerfil } from '../../domain/audience-filter.js';
import type { ItemBase, Perfil } from '../../domain/types.js';
import { dentroDaMargem, passaGerada, type ItemRelevante } from '../search.js';
import type { Camada, Contexto } from '../context.js';
import {
  ehAssuntoSemConteudo,
  ehConducao,
  ehListaBeneficios,
  temasMencionados,
  pareceContinuacao,
  removerSaudacaoInicial,
  TEMA_CONDUCAO,
  TEMA_DADO_PESSOAL,
  TEMA_FORA_DE_ESCOPO,
  TEMAS_SEM_LACUNA,
} from '../conversation.js';
import { mensagens } from '../messages.js';

/** Abaixo disso, a resposta gerada não é usada e a pergunta vai para a camada 8 */
export const CONFIANCA_MINIMA = 0.5;
/** Abaixo disso (e acima da mínima), a resposta gerada leva a oferta de atendente */
export const CONFIANCA_OFERTA_ATENDENTE = 0.7;

/** Itens da base que vão para o gerador; vazio quando nenhum é relevante */
async function escolherCandidatos({ ranking, limiares, principal, sessao, texto }: Contexto): Promise<ItemRelevante[]> {
  // Itens sensíveis nunca entram numa resposta gerada
  // Os 3 primeiros relevantes e os seguintes quase empatados com o 1º (MARGEM_TRECHOS, até MAX_TRECHOS)
  const candidatos = (await ranking())
    .filter((resultado) => !resultado.item.sensivel && passaGerada(resultado, limiares))
    .filter((resultado, posicao, lista) => dentroDaMargem(posicao, resultado.similaridade, lista[0].similaridade));
  if (principal) {
    // O item achado pela camada 6 vai na frente, para a resposta ser aplicada ao caso da pessoa
    const indice = candidatos.findIndex(({ item }) => item.id === principal.id);
    if (indice > 0) candidatos.unshift(...candidatos.splice(indice, 1));
  }
  if (candidatos.length > 0) return cobrirTemasCitados(candidatos, await ranking(), texto);

  // Continuação da resposta anterior: usa os itens do tema dela
  const anterior = sessao.ultimaResposta;
  if (!anterior || !pareceContinuacao(texto)) return [];
  return anterior.itensUsados
    .filter((item) => !item.sensivel)
    .map((item) => ({ item, similaridade: anterior.confianca }));
}

/**
 * Pergunta que cita 2 ou mais temas ("o vale e o plano"): o melhor item de cada tema citado vai na frente,
 * para a resposta cobrir todos. Só reordena itens do ranking, que já vem filtrado pelo perfil.
 */
function cobrirTemasCitados(candidatos: ItemRelevante[], ranking: ItemRelevante[], texto: string): ItemRelevante[] {
  const citados = temasMencionados(texto, true);
  if (citados.length < 2) return candidatos;
  const frente = citados.flatMap(
    (tema) => candidatos.find(({ item }) => item.tema === tema) ?? ranking.find(({ item }) => item.tema === tema && !item.sensivel) ?? [],
  );
  const ids = new Set(frente.map(({ item }) => item.id));
  return [...frente, ...candidatos.filter(({ item }) => !ids.has(item.id))];
}

/** Um item por tema liberado para o perfil: o de público mais específico (ex.: o plano do nível da pessoa) */
function umItemPorTema(perfil: Perfil): ItemRelevante[] {
  const especificidade = (item: ItemBase) => Object.values(item.publico).filter((valores) => valores?.length).length;
  const porTema = new Map<string, ItemBase>();
  for (const item of itensParaPerfil(perfil, todosItens)) {
    if (item.sensivel) continue;
    const atual = porTema.get(item.tema);
    if (!atual || especificidade(item) > especificidade(atual)) porTema.set(item.tema, item);
  }
  const ordem = (tema: string) => temas.find(({ nome }) => nome === tema)?.ordem ?? Number.MAX_SAFE_INTEGER;
  return [...porTema.values()]
    .sort((a, b) => ordem(a.tema) - ordem(b.tema))
    .map((item) => ({ item, similaridade: 1 }));
}

/** Respostas fixas dos temas sem lacuna: o texto do Claude não é usado, porque não vem da base */
const RESPOSTAS_FIXAS: Record<string, (nome?: string) => string> = {
  [TEMA_CONDUCAO]: mensagens.convidarDuvida,
  [TEMA_FORA_DE_ESCOPO]: mensagens.foraDeEscopo,
  [TEMA_DADO_PESSOAL]: mensagens.dadoPessoal,
};

// Camada 7: resposta gerada a partir dos itens mais próximos (Claude, ou roteirizada sem chave).
// Só gera com itens da base: sem item relevante, o gerador não é chamado.
export const camada7Gerada: Camada = async (contexto) => {
  const { perfil, sessao, mensagem, texto, gerador, semNome } = contexto;
  if (!perfil.cadastrado) return null;
  const nome = semNome ? undefined : perfil.primeiroNome;

  // Assunto de Pessoas sem conteúdo na base (bônus, feriado...): camada 8, sem chamar o gerador
  if (ehAssuntoSemConteudo(texto)) return null;

  // "Quais benefícios eu tenho?": sem busca, um trecho por tema liberado para o perfil
  const listaBeneficios = ehListaBeneficios(texto);
  const candidatos = listaBeneficios ? umItemPorTema(perfil) : await escolherCandidatos(contexto);
  if (candidatos.length === 0) {
    // Mensagem que só anuncia uma nova dúvida: convite fixo, sem chamar o gerador
    if (ehConducao(texto)) {
      return { respostas: [mensagens.convidarDuvida(nome)], confianca: 1, itensUsados: [], tema: TEMA_CONDUCAO };
    }
    return null;
  }

  const { memoria, perguntaReescrita } = contexto;
  const gerada = await gerador.gerar(mensagem, perfil, candidatos, await memoria.turns(), {
    semNome,
    resumo: memoria.summary,
    perguntaReescrita,
    listaBeneficios,
  });
  // O consumo conta mesmo quando a resposta é descartada
  contexto.llm = gerada.llm;
  contexto.custoLlmUsd += gerada.custoUsd;
  if (gerada.llm.modo === 'claude') contexto.chamadas.push({ tipo: 'resposta', custoUsd: gerada.custoUsd });
  if (gerada.confianca < CONFIANCA_MINIMA) return null;

  // Condução, fora de escopo e dado pessoal não contam para o transbordo, nem para um lado nem para o outro
  if (gerada.tema && TEMAS_SEM_LACUNA.has(gerada.tema)) {
    const resposta = RESPOSTAS_FIXAS[gerada.tema](nome);
    return { respostas: [resposta], confianca: gerada.confianca, itensUsados: [], tema: gerada.tema };
  }

  sessao.semCertezaSeguidas = 0;
  // Conversa já iniciada (ou resposta no balão da confirmação): sem novo "Oi, Bruno!", mesmo que o Claude cumprimente
  const conversaIniciada = sessao.historico.length > 0 || semNome;
  const resposta = conversaIniciada ? removerSaudacaoInicial(gerada.texto, perfil.primeiroNome) : gerada.texto;
  // Claude com pouca certeza: a oferta de atendente vai no mesmo balão (no roteirizado, a "confiança" é a similaridade)
  const poucaCerteza = gerada.llm.modo === 'claude' && gerada.confianca < CONFIANCA_OFERTA_ATENDENTE;
  return {
    respostas: [poucaCerteza ? `${resposta} ${mensagens.ofertaAtendente}` : resposta],
    confianca: gerada.confianca,
    itensUsados: gerada.itensUsados,
    tema: gerada.tema,
  };
};
