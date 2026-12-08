import { AIMessage, type BaseMessage, type UsageMetadata } from '@langchain/core/messages';
import { vi } from 'vitest';
import { GeradorClaude, type CriarModeloChat, type ModeloChat, type OpcoesClaude } from '../../src/pipeline/claude-generator.js';
import { OrcamentoDiario } from '../../src/pipeline/budget.js';

// Modelo de chat falso no formato do ChatAnthropic do LangChain: sem rede, com as chamadas registradas.

export const PRECOS = { entrada: 0.1, saida: 0.5, cacheLeitura: 0.01, cacheEscrita: 0.125 };

/** usage_metadata do LangChain: input_tokens já soma os tokens de cache (3500 + 1000 + 2000) */
export const USO: UsageMetadata = {
  input_tokens: 6500,
  output_tokens: 250,
  total_tokens: 6750,
  input_token_details: { cache_read: 1000, cache_creation: 2000 },
};
/** 3500 × 0,10 + 250 × 0,50 + 1000 × 0,01 + 2000 × 0,125 = 735 US$ por milhão */
export const CUSTO_USO = 0.000735;

/** Uso de uma chamada curta (reescrita ou resumo): 200 × 0,10 + 20 × 0,50 = 30 US$ por milhão */
export const USO_CURTO: UsageMetadata = { input_tokens: 200, output_tokens: 20, total_tokens: 220 };
export const CUSTO_USO_CURTO = 0.00003;

type Responder<T> = (mensagens: BaseMessage[], opcoes: { signal?: AbortSignal }) => Promise<T>;

export interface OpcoesChatFalso {
  /** Objeto que o withStructuredOutput devolve como "parsed" (resposta da camada 7) */
  resposta?: Responder<unknown>;
  /** Texto das chamadas curtas (reescrita e resumo) */
  texto?: Responder<string>;
  uso?: UsageMetadata;
  usoCurto?: UsageMetadata;
  /** stop_reason da resposta estruturada (ex.: "max_tokens" para saída cortada) */
  stopReason?: string;
}

export function criarChatFalso(opcoes: OpcoesChatFalso = {}) {
  const resposta = vi.fn<Responder<unknown>>(opcoes.resposta ?? (async () => ({})));
  const texto = vi.fn<Responder<string>>(opcoes.texto ?? (async () => 'pergunta reescrita'));
  const configs: { maxTokens: number }[] = [];
  const estruturados: unknown[] = [];

  const criarModelo: CriarModeloChat = (config) => {
    configs.push(config);
    const modelo: ModeloChat = {
      async invoke(mensagens, chamada) {
        const conteudo = await texto(mensagens, chamada ?? {});
        return new AIMessage({ content: conteudo, usage_metadata: opcoes.usoCurto ?? USO_CURTO });
      },
      withStructuredOutput(_schema, config) {
        estruturados.push(config);
        return {
          async invoke(mensagens, chamada) {
            const parsed = await resposta(mensagens, chamada ?? {});
            const raw = new AIMessage({
              content: '',
              usage_metadata: opcoes.uso ?? USO,
              response_metadata: { stop_reason: opcoes.stopReason ?? 'tool_use' },
            });
            return { raw, parsed };
          },
        };
      },
    };
    return modelo;
  };

  return { criarModelo, resposta, texto, configs, estruturados };
}

export function montarGeradorFalso(chat: OpcoesChatFalso = {}, extras: Partial<OpcoesClaude> = {}) {
  const falso = criarChatFalso(chat);
  const gerador = new GeradorClaude({
    criarModelo: falso.criarModelo,
    modelo: 'claude-haiku-5-5',
    maxTokens: 400,
    timeoutMs: 1000,
    limitePorMinuto: 20,
    precos: PRECOS,
    orcamento: new OrcamentoDiario(0.5),
    registro: { warn: () => {} },
    ...extras,
  });
  return { gerador, ...falso };
}
