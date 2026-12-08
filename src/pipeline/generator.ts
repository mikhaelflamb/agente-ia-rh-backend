import { ChatAnthropic } from '@langchain/anthropic';
import { env } from '../env.js';
import type { ItemBase, PerfilCadastrado } from '../domain/types.js';
import type { ItemRelevante } from './search.js';
import { GeradorClaude, type ModeloChat } from './claude-generator.js';
import { ehConducao, TEMA_CONDUCAO } from './conversation.js';
import { mensagens } from './messages.js';
import { normalizarTexto } from './normalize.js';
import { OrcamentoDiario } from './budget.js';
import type { Troca } from './sessions.js';

export type ModoLlm = 'claude' | 'roteirizado' | 'fallback' | 'orcamento-esgotado';

/** Como a resposta foi gerada, para a saída do /api/chat */
export interface InfoLlm {
  modo: ModoLlm;
  modelo?: string;
  tokensEntrada?: number;
  tokensSaida?: number;
  tokensCacheLeitura?: number;
  tokensCacheEscrita?: number;
  /** Chamadas ao Claude nesta mensagem, com o custo de cada uma (no /api/chat, sempre presente) */
  chamadas?: ChamadaLlm[];
}

/** Uma chamada ao Claude: resposta (camada 7), reescrita da pergunta ou resumo da memória */
export interface ChamadaLlm {
  tipo: 'reescrita' | 'resumo' | 'resposta';
  custoUsd: number;
}

export interface RespostaGerada {
  texto: string;
  /** 0 a 1 */
  confianca: number;
  itensUsados: ItemBase[];
  /** Tema da base; "conducao" quando a mensagem só conduz a conversa */
  tema?: string;
  llm: InfoLlm;
  /** Custo real da chamada ao Claude (0 sem IA) */
  custoUsd: number;
}

export interface OpcoesGeracao {
  /** A resposta vai no mesmo balão da confirmação: não abrir com o nome da pessoa */
  semNome?: boolean;
  /** Resumo das trocas antigas da memória da conversa */
  resumo?: string;
  /** Pergunta completa reescrita a partir do histórico (continuações) */
  perguntaReescrita?: string;
  /** "Quais benefícios eu tenho?": os itens são um por tema liberado para o perfil, e todos entram na resposta */
  listaBeneficios?: boolean;
}

/** Primeira frase de uma resposta aprovada (resumo de 1 linha na lista de benefícios) */
const primeiraFrase = (texto: string) => texto.split(/(?<=[.!?])\s/)[0];

/** Resultado das chamadas curtas ao Claude (reescrita da pergunta e resumo da memória) */
export interface RespostaAuxiliar {
  texto: string;
  custoUsd: number;
}

// Camada 7 depende só desta interface: o GeradorClaude e o GeradorRoteirizado são trocáveis
export interface GeradorResposta {
  /** Modo quando tudo corre bem: "claude" ou "roteirizado" */
  readonly modo: 'claude' | 'roteirizado';
  gerar(
    pergunta: string,
    perfil: PerfilCadastrado,
    itens: ItemRelevante[],
    historico: Troca[],
    opcoes?: OpcoesGeracao,
  ): Promise<RespostaGerada>;
  /** Pergunta completa e independente a partir do histórico; sem ele (roteirizado), a esteira concatena */
  reescrever?(mensagem: string, historico: Troca[], resumo?: string): Promise<RespostaAuxiliar | null>;
  /** Resumo das trocas antigas da memória; sem ele (roteirizado), elas são descartadas */
  resumir?(trocas: Troca[], resumoAnterior?: string): Promise<RespostaAuxiliar | null>;
}

const ITENS_POR_RESPOSTA = 2;

/** Sem IA: junta as respostas aprovadas dos itens mais próximos, com uma frase de abertura */
export class GeradorRoteirizado implements GeradorResposta {
  readonly modo = 'roteirizado';

  async gerar(
    pergunta: string,
    perfil: PerfilCadastrado,
    itens: ItemRelevante[],
    _historico: Troca[],
    opcoes: OpcoesGeracao = {},
  ): Promise<RespostaGerada> {
    const nome = opcoes.semNome ? undefined : perfil.primeiroNome;
    if (ehConducao(normalizarTexto(pergunta))) {
      return {
        texto: mensagens.convidarDuvida(nome),
        confianca: 1,
        itensUsados: [],
        tema: TEMA_CONDUCAO,
        llm: { modo: 'roteirizado' },
        custoUsd: 0,
      };
    }

    if (opcoes.listaBeneficios) {
      const linhas = itens.map(({ item }) => `${item.tema}: ${primeiraFrase(item.respostaAprovada)}`);
      return {
        texto: [mensagens.aberturaBeneficios(nome), ...linhas, mensagens.fechamentoBeneficios].join('\n\n'),
        confianca: itens.length > 0 ? 1 : 0,
        itensUsados: itens.map(({ item }) => item),
        llm: { modo: 'roteirizado' },
        custoUsd: 0,
      };
    }

    const escolhidos = itens.slice(0, ITENS_POR_RESPOSTA);
    const corpo = escolhidos.map(({ item }) => item.respostaAprovada).join('\n\n');
    return {
      texto: `${mensagens.aberturaGerada(nome)}\n\n${corpo}`,
      confianca: escolhidos[0]?.similaridade ?? 0,
      itensUsados: escolhidos.map(({ item }) => item),
      tema: escolhidos[0]?.item.tema,
      llm: { modo: 'roteirizado' },
      custoUsd: 0,
    };
  }
}

/** Gasto do dia com o Claude, compartilhado pelo processo */
export const orcamentoDiario = new OrcamentoDiario(env.LLM_ORCAMENTO_DIARIO_USD);

/** Claude quando houver ANTHROPIC_API_KEY; senão, o roteirizado */
export function criarGerador(): GeradorResposta {
  if (!env.ANTHROPIC_API_KEY) return new GeradorRoteirizado();
  const apiKey = env.ANTHROPIC_API_KEY;
  return new GeradorClaude({
    // LangChain: um ChatAnthropic por uso (resposta, reescrita e resumo), sem novas tentativas automáticas
    criarModelo: ({ maxTokens }) =>
      new ChatAnthropic({
        apiKey,
        model: env.ANTHROPIC_MODEL,
        maxTokens,
        maxRetries: 0,
        // Saída estruturada usa ferramenta forçada, que exige o thinking desligado
        thinking: { type: 'disabled' },
      }) as unknown as ModeloChat,
    modelo: env.ANTHROPIC_MODEL,
    maxTokens: env.LLM_MAX_TOKENS,
    timeoutMs: env.LLM_TIMEOUT_MS,
    limitePorMinuto: env.LLM_LIMITE_POR_MINUTO,
    precos: {
      entrada: env.LLM_PRECO_ENTRADA_USD_MTOK,
      saida: env.LLM_PRECO_SAIDA_USD_MTOK,
      cacheLeitura: env.LLM_PRECO_CACHE_LEITURA_USD_MTOK,
      cacheEscrita: env.LLM_PRECO_CACHE_ESCRITA_USD_MTOK,
    },
    orcamento: orcamentoDiario,
  });
}
