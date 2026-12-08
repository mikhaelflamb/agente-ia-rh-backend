import { buscarPerfil, itens as todosItens } from '../data/loader.js';
import type { Perfil } from '../domain/types.js';
import { TfidfRetriever, type Retriever } from '../rag/retriever.js';
import { isContentTurn, memoryFor } from '../rag/memory.js';
import { needsRewrite, rewriteQuestion } from '../rag/rewrite.js';
import { passaGerada, type ItemRelevante } from './search.js';
import { camada1Controle } from './layers/layer1-control.js';
import { camada2Identificacao } from './layers/layer2-identification.js';
import { camada3Atendente } from './layers/layer3-human-agent.js';
import { camada4Comandos } from './layers/layer4-commands.js';
import { camada5Seguranca } from './layers/layer5-safety.js';
import { camada6Aprovadas } from './layers/layer6-approved.js';
import { camada7Gerada } from './layers/layer7-generated.js';
import { camada8SemCerteza } from './layers/layer8-uncertain.js';
import type { Camada, Contexto, Resultado } from './context.js';
import { env } from '../env.js';
import { contarMensagens, estaBloqueado, registrarMensagem } from './employee-control.js';
import { criarGerador, type ChamadaLlm, type GeradorResposta, type InfoLlm } from './generator.js';
import { mensagens } from './messages.js';
import { normalizarTexto } from './normalize.js';
import { obterOuCriarSessao, registrarTroca, type EstadoSessao, type Sessao } from './sessions.js';

const CAMADAS: { nome: string; executar: Camada }[] = [
  { nome: 'Recepção e controle', executar: camada1Controle },
  { nome: 'Identificação', executar: camada2Identificacao },
  { nome: 'Atendimento humano ativo', executar: camada3Atendente },
  { nome: 'Comandos e mensagens padrão', executar: camada4Comandos },
  { nome: 'Filtro de segurança', executar: camada5Seguranca },
  { nome: 'Respostas aprovadas', executar: camada6Aprovadas },
  { nome: 'Resposta gerada', executar: camada7Gerada },
  { nome: 'Sem certeza', executar: camada8SemCerteza },
];

export interface PassoTrilha {
  camada: number;
  nome: string;
  resultado: 'passou' | 'resolveu' | 'pulou';
}

export interface SaidaChat {
  sessaoId: string;
  respostas: string[];
  camada: number;
  trilha: PassoTrilha[];
  estadoSessao: EstadoSessao;
  confianca?: number;
  itensUsados?: { id: string; tema: string; perguntaPrincipal: string }[];
  /** Pergunta usada na busca quando a mensagem é continuação (reescrita pelo Claude ou concatenada) */
  perguntaReescrita?: string;
  transbordo: boolean;
  alerta: boolean;
  custo: { mensagensBot: number; llmUsd: number };
  llm: InfoLlm;
  /** A camada 7 chamou o gerador nesta mensagem, mesmo que a resposta tenha sido descartada (camada 8) */
  llmUsada: boolean;
  /** Com o atendente ativo, o perfil passou do limite por minuto: a mensagem foi encaminhada e o log registra um aviso */
  limiteExcedido?: true;
  /** Uso interno (log): a mensagem foi tratada na identificação e pode ter CPF e nascimento. A rota não devolve. */
  mensagemDeIdentificacao?: true;
}

export class PerfilNaoEncontrado extends Error {}

export const MENSAGEM_OMITIDA = '(dados de identificação omitidos)';

// Claude quando houver ANTHROPIC_API_KEY; senão, o roteirizado
let gerador: GeradorResposta = criarGerador();

// Busca da esteira (RETRIEVER); o app troca pelo buscador configurado ao subir
let buscador: Retriever = new TfidfRetriever();

/** Troca o buscador das camadas 4 a 8 (TF-IDF ou embeddings) */
export function definirBuscador(novo: Retriever) {
  buscador = novo;
}

export function buscadorAtual(): Retriever {
  return buscador;
}

/** Troca o gerador da camada 7 (os testes injetam um GeradorClaude com cliente mockado); sem argumento, volta ao padrão */
export function definirGerador(novo?: GeradorResposta) {
  gerador = novo ?? criarGerador();
}

/** Todos os itens liberados para o perfil, ordenados pelo buscador configurado */
async function buscarItens(texto: string, perfil: Perfil): Promise<ItemRelevante[]> {
  const resultados = await buscador.search(texto, perfil, todosItens.length);
  return resultados.map(({ item, score, approved, relevant }) => ({
    item,
    similaridade: score,
    aprovado: approved,
    relevante: relevant,
  }));
}

interface Rodada {
  resultado: Resultado;
  camada: number;
  trilha: PassoTrilha[];
  llm?: InfoLlm;
  custoLlmUsd: number;
  chamadas: ChamadaLlm[];
  perguntaReescrita?: string;
}

async function rodarCamadas(
  perfil: Perfil,
  sessao: Sessao,
  mensagem: string,
  mensagensNoMinuto: number,
  semNome = false,
): Promise<Rodada> {
  // Perfil bloqueado (em qualquer sessão): a camada 2 responde e nenhuma outra roda
  if (perfil.cadastrado && estaBloqueado(perfil.id)) {
    sessao.estado = 'bloqueado';
    const trilha = CAMADAS.map(({ nome }, indice): PassoTrilha => ({
      camada: indice + 1,
      nome,
      resultado: indice === 1 ? 'resolveu' : 'pulou',
    }));
    return { resultado: { respostas: [mensagens.bloqueado] }, camada: 2, trilha, custoLlmUsd: 0, chamadas: [] };
  }
  // O bloqueio venceu ou foi liberado: a sessão volta a pedir a confirmação
  if (perfil.cadastrado && sessao.estado === 'bloqueado') {
    sessao.estado = 'aguardando-confirmacao';
    sessao.confirmacaoPedida = false;
  }

  let ranking: Promise<ItemRelevante[]> | undefined;
  const limiares = buscador.thresholds;
  const contexto: Contexto = {
    perfil,
    sessao,
    mensagem,
    texto: normalizarTexto(mensagem),
    semNome,
    mensagensNoMinuto,
    gerador,
    ranking: () => (ranking ??= buscarComContexto()),
    limiares,
    memoria: memoryFor(sessao.id),
    rankingComContexto: false,
    custoLlmUsd: 0,
    chamadas: [],
  };

  // Similaridade baixa: tenta de novo juntando a pergunta anterior do colaborador
  async function buscarComContexto(): Promise<ItemRelevante[]> {
    const direto = await buscarItens(mensagem, perfil);
    const diretoTemTema = passaGerada(direto[0], limiares);

    // Continuação, com chave: o Claude reescreve a pergunta a partir da memória e a busca usa a reescrita
    if (needsRewrite(contexto.texto, diretoTemTema)) {
      const { memoria } = contexto;
      const reescrita = await rewriteQuestion(gerador, mensagem, await memoria.turns(), memoria.summary);
      if (reescrita) {
        contexto.custoLlmUsd += reescrita.costUsd;
        contexto.chamadas.push({ tipo: 'reescrita', custoUsd: reescrita.costUsd });
      }
      if (reescrita?.question) {
        const comReescrita = await buscarItens(reescrita.question, perfil);
        // Reescrita que não acha nada na base não substitui a busca: segue o caminho sem reescrita
        if (passaGerada(comReescrita[0], limiares)) {
          contexto.perguntaReescrita = reescrita.question;
          contexto.rankingComContexto = true;
          return comReescrita;
        }
      }
    }

    // Sem chave (ou se a reescrita falhar): similaridade baixa tenta de novo juntando a pergunta anterior
    if (diretoTemTema) return direto;
    const anterior = sessao.historico.filter((troca) => troca.pergunta !== MENSAGEM_OMITIDA).at(-1)?.pergunta;
    if (!anterior) return direto;
    const juntando = await buscarItens(`${anterior} ${mensagem}`, perfil);
    if (!passaGerada(juntando[0], limiares)) return direto;
    contexto.rankingComContexto = true;
    contexto.perguntaReescrita = `${anterior} ${mensagem}`;
    return juntando;
  }

  const trilha: PassoTrilha[] = [];
  let resolvida: { resultado: Resultado; camada: number } | undefined;

  for (const [indice, { nome, executar }] of CAMADAS.entries()) {
    const camada = indice + 1;
    if (resolvida) {
      trilha.push({ camada, nome, resultado: 'pulou' });
      continue;
    }
    const resultado = await executar(contexto);
    trilha.push({ camada, nome, resultado: resultado ? 'resolveu' : 'passou' });
    if (resultado) resolvida = { resultado, camada };
  }

  if (!resolvida) throw new Error('Nenhuma camada resolveu a mensagem');
  return {
    ...resolvida,
    trilha,
    llm: contexto.llm,
    custoLlmUsd: contexto.custoLlmUsd,
    chamadas: contexto.chamadas,
    perguntaReescrita: contexto.perguntaReescrita,
  };
}

/** Palavras da dúvida usadas quando ela não tem tema na base */
const PALAVRAS_SEM_TEMA = 5;

/** Tema do item mais próximo da dúvida (quando relevante) ou, sem ele, as primeiras palavras dela */
async function temaDaDuvida(duvida: string, perfil: Perfil): Promise<string> {
  const [primeiro] = await buscarItens(duvida, perfil);
  if (passaGerada(primeiro, buscador.thresholds)) return primeiro.item.tema;
  const palavras = duvida.replace(/[?!.]+$/, '').trim().split(/\s+/);
  const inicio = palavras.slice(0, PALAVRAS_SEM_TEMA).join(' ');
  return `"${palavras.length > PALAVRAS_SEM_TEMA ? `${inicio}...` : inicio}"`;
}

/** Guarda o tema da última resposta resolvida, para a próxima mensagem poder continuar nele */
function lembrarResposta(sessao: Sessao, camada: number, resultado: Resultado) {
  const itensUsados = resultado.itensUsados ?? [];
  if ((camada === 6 || camada === 7) && !resultado.transbordo && itensUsados.length > 0) {
    sessao.ultimaResposta = {
      tema: resultado.tema ?? itensUsados[0].tema,
      itensUsados,
      confianca: resultado.confianca ?? 0,
    };
  } else if (camada === 8 || resultado.transbordo) {
    sessao.ultimaResposta = undefined;
  }
}

/** Passa a mensagem pela esteira de 8 camadas e devolve a resposta do bot */
export async function processarMensagem(entrada: {
  perfilId: string;
  mensagem: string;
  sessaoId?: string;
}): Promise<SaidaChat> {
  const perfil = buscarPerfil(entrada.perfilId);
  if (!perfil) throw new PerfilNaoEncontrado(`Perfil "${entrada.perfilId}" não encontrado.`);

  const sessao = obterOuCriarSessao(perfil.id, entrada.sessaoId);
  // O limite por minuto vale para o perfil: trocar de sessão não zera a contagem.
  // Só contam as mensagens da esteira do bot: com o atendente ativo, toda mensagem é encaminhada.
  const comAtendente = sessao.estado === 'com-atendente';
  const mensagensNoMinuto = comAtendente ? contarMensagens(perfil.id) : registrarMensagem(perfil.id);
  const limiteExcedido = comAtendente && mensagensNoMinuto > env.LIMITE_POR_MINUTO;

  let rodada = await rodarCamadas(perfil, sessao, entrada.mensagem, mensagensNoMinuto);
  const eraIdentificacao = rodada.camada === 2;
  const { outrasPendentes = [] } = rodada.resultado;
  let respostas = rodada.resultado.respostas;
  let llm = rodada.llm;
  let custoLlmUsd = rodada.custoLlmUsd;
  const chamadas = [...rodada.chamadas];

  // Dúvida guardada antes da identificação: responde logo depois da confirmação
  const pendente = rodada.resultado.reprocessar;
  if (pendente) {
    rodada = await rodarCamadas(perfil, sessao, pendente, mensagensNoMinuto, true);
    // A confirmação vai no mesmo balão da resposta: cada balão é uma mensagem cobrada no WhatsApp
    const [primeira, ...demais] = rodada.resultado.respostas;
    respostas = [`${respostas[0]} ${primeira}`, ...demais];
    llm = rodada.llm ?? llm;
    custoLlmUsd += rodada.custoLlmUsd;
    chamadas.push(...rodada.chamadas);
    // As outras dúvidas guardadas só são lembradas, no mesmo balão
    if (outrasPendentes.length > 0) {
      const temas = [...new Set(await Promise.all(outrasPendentes.map((outra) => temaDaDuvida(outra, perfil))))];
      respostas[respostas.length - 1] += ` ${mensagens.outrasDuvidas(temas)}`;
    }
  }

  // Mensagens da identificação podem ter CPF e nascimento: não entram no histórico (que vai para o Claude)
  const pergunta = eraIdentificacao ? MENSAGEM_OMITIDA : entrada.mensagem;
  registrarTroca(sessao, { pergunta, respostas });

  const { resultado } = rodada;
  lembrarResposta(sessao, rodada.camada, resultado);

  // Memória da conversa: só trocas de conteúdo; a dúvida pendente entra no lugar da mensagem de confirmação
  const perguntaDeConteudo = pendente ?? entrada.mensagem;
  if (isContentTurn(rodada.camada, resultado, perguntaDeConteudo)) {
    const troca = { pergunta: perguntaDeConteudo, respostas: resultado.respostas };
    const custoResumo = await memoryFor(sessao.id).add(troca, gerador.resumir?.bind(gerador));
    // A troca que tira as mais antigas da janela faz o Claude resumir, mesmo numa resposta da camada 6
    if (custoResumo > 0) chamadas.push({ tipo: 'resumo', custoUsd: custoResumo });
    custoLlmUsd += custoResumo;
  }

  return {
    sessaoId: sessao.id,
    respostas,
    camada: rodada.camada,
    trilha: rodada.trilha,
    perguntaReescrita: rodada.perguntaReescrita,
    estadoSessao: sessao.estado,
    confianca: resultado.confianca,
    itensUsados: resultado.itensUsados?.map(({ id, tema, perguntaPrincipal }) => ({
      id,
      tema,
      perguntaPrincipal,
    })),
    transbordo: resultado.transbordo ?? false,
    alerta: resultado.alerta ?? false,
    custo: { mensagensBot: respostas.length, llmUsd: custoLlmUsd },
    // Sem chamada ao gerador nesta mensagem, informa só o modo configurado
    llm: { ...(llm ?? { modo: gerador.modo }), chamadas },
    llmUsada: llm !== undefined,
    ...(limiteExcedido && { limiteExcedido }),
    // Com dúvida pendente, a camada final é outra, mas a mensagem digitada era a confirmação
    ...(eraIdentificacao && { mensagemDeIdentificacao: true as const }),
  };
}
