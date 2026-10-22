import { passaGerada, type ItemRelevante } from '../busca.js';
import type { Camada, Contexto } from '../contexto.js';
import {
  ehConducao,
  pareceContinuacao,
  removerSaudacaoInicial,
  TEMA_CONDUCAO,
  TEMA_DADO_PESSOAL,
  TEMA_FORA_DE_ESCOPO,
  TEMAS_SEM_LACUNA,
} from '../conversa.js';
import { mensagens } from '../mensagens.js';

/** Abaixo disso, a resposta gerada não é usada e a pergunta vai para a camada 8 */
export const CONFIANCA_MINIMA = 0.5;

/** Itens da base que vão para o gerador; vazio quando nenhum é relevante */
async function escolherCandidatos({ ranking, limiares, principal, sessao, texto }: Contexto): Promise<ItemRelevante[]> {
  // Itens sensíveis nunca entram numa resposta gerada
  const candidatos = (await ranking()).filter(
    (resultado) => !resultado.item.sensivel && passaGerada(resultado, limiares),
  );
  if (principal) {
    // O item achado pela camada 6 vai na frente, para a resposta ser aplicada ao caso da pessoa
    const indice = candidatos.findIndex(({ item }) => item.id === principal.id);
    if (indice > 0) candidatos.unshift(...candidatos.splice(indice, 1));
  }
  if (candidatos.length > 0) return candidatos;

  // Continuação da resposta anterior: usa os itens do tema dela
  const anterior = sessao.ultimaResposta;
  if (!anterior || !pareceContinuacao(texto)) return [];
  return anterior.itensUsados
    .filter((item) => !item.sensivel)
    .map((item) => ({ item, similaridade: anterior.confianca }));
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

  const candidatos = await escolherCandidatos(contexto);
  if (candidatos.length === 0) {
    // Mensagem que só anuncia uma nova dúvida: convite fixo, sem chamar o gerador
    if (ehConducao(texto)) {
      return { respostas: [mensagens.convidarDuvida(nome)], confianca: 1, itensUsados: [], tema: TEMA_CONDUCAO };
    }
    return null;
  }

  const { memoria, perguntaReescrita } = contexto;
  const gerada = await gerador.gerar(mensagem, perfil, candidatos, await memoria.trocas(), {
    semNome,
    resumo: memoria.resumo,
    perguntaReescrita,
  });
  // O consumo conta mesmo quando a resposta é descartada
  contexto.llm = gerada.llm;
  contexto.custoLlmUsd += gerada.custoUsd;
  if (gerada.confianca < CONFIANCA_MINIMA) return null;

  // Condução, fora de escopo e dado pessoal não contam para o transbordo, nem para um lado nem para o outro
  if (gerada.tema && TEMAS_SEM_LACUNA.has(gerada.tema)) {
    const resposta = RESPOSTAS_FIXAS[gerada.tema](nome);
    return { respostas: [resposta], confianca: gerada.confianca, itensUsados: [], tema: gerada.tema };
  }

  sessao.semCertezaSeguidas = 0;
  // Conversa já iniciada (ou resposta no balão da confirmação): sem novo "Oi, Bruno!", mesmo que o Claude cumprimente
  const conversaIniciada = sessao.historico.length > 0 || semNome;
  return {
    respostas: [conversaIniciada ? removerSaudacaoInicial(gerada.texto, perfil.primeiroNome) : gerada.texto],
    confianca: gerada.confianca,
    itensUsados: gerada.itensUsados,
    tema: gerada.tema,
  };
};
