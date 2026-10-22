import Anthropic from '@anthropic-ai/sdk';
import { env } from '../env.js';
import type { ItemBase, PerfilCadastrado } from '../dominio/tipos.js';
import type { ItemRelevante } from './busca.js';
import { GeradorClaude } from './gerador-claude.js';
import { ehConducao, TEMA_CONDUCAO } from './conversa.js';
import { mensagens } from './mensagens.js';
import { normalizarTexto } from './normalizar.js';
import { OrcamentoDiario } from './orcamento.js';
import type { Troca } from './sessoes.js';

export type ModoLlm = 'claude' | 'roteirizado' | 'fallback' | 'orcamento-esgotado';

/** Como a resposta foi gerada, para a saída do /api/chat */
export interface InfoLlm {
  modo: ModoLlm;
  modelo?: string;
  tokensEntrada?: number;
  tokensSaida?: number;
  tokensCacheLeitura?: number;
  tokensCacheEscrita?: number;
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
  return new GeradorClaude({
    cliente: new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }),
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
