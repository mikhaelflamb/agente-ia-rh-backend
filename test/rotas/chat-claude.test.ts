import type Anthropic from '@anthropic-ai/sdk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calcularCustoUsd, GeradorClaude, type OpcoesClaude } from '../../src/esteira/gerador-claude.js';
import { buscarPerfil } from '../../src/data/carregar.js';
import type { PerfilCadastrado } from '../../src/dominio/tipos.js';
import { OrcamentoDiario } from '../../src/esteira/orcamento.js';
import { criarAppDeTeste, ids } from '../helpers/app.js';

// Casos cobertos (POST /api/chat com o GeradorClaude e o cliente da Anthropic mockado, sem rede):
// - a camada 7 usa o mock e devolve o modo "claude" com os tokens
// - o custo da resposta é calculado a partir do usage
// - itensUsados vazio → camada 8
// - erro do cliente → fallback roteirizado
// - orçamento esgotado → modo "orcamento-esgotado", sem chamar o mock
// - pergunta sem item relevante não chama o mock
// - pelo fluxo real da conversa, as mensagens de identificação não entram no histórico enviado à LLM

const PRECOS = { entrada: 1, saida: 5, cacheLeitura: 0.1, cacheEscrita: 1.25 };
const USO = {
  input_tokens: 2000,
  output_tokens: 300,
  cache_read_input_tokens: 1500,
  cache_creation_input_tokens: 0,
} as Anthropic.Usage;

const RESPOSTA_PADRAO = {
  resposta: 'Bruno, como você entrou no dia 10, o mês da admissão é proporcional.',
  tema: 'Vale Alimentação / Refeição',
  confianca: 0.9,
  itensUsados: ['va-admissao-valor'],
};

let saidaFerramenta: unknown = RESPOSTA_PADRAO;
let falhar = false;

const create = vi.fn(async () => {
  if (falhar) throw Object.assign(new Error('falha simulada'), { status: 500 });
  return {
    model: 'claude-haiku-5-5',
    usage: USO,
    content: [{ type: 'tool_use', id: 'toolu_1', name: 'responder', input: saidaFerramenta }],
  } as unknown as Anthropic.Message;
});

const orcamento = new OrcamentoDiario(1);

const teste = criarAppDeTeste({
  gerador: new GeradorClaude({
    cliente: { messages: { create } } as unknown as OpcoesClaude['cliente'],
    modelo: 'claude-haiku-5-5',
    maxTokens: 400,
    timeoutMs: 1000,
    limitePorMinuto: 1000,
    precos: PRECOS,
    orcamento,
    registro: { warn: () => {} },
  }),
});

const CASO_ESPECIFICO = 'Entrei no dia 10. Quando vou receber o valor cheio?';

beforeEach(() => {
  saidaFerramenta = RESPOSTA_PADRAO;
  falhar = false;
  orcamento.zerar();
  create.mockClear();
});

describe('POST /api/chat no modo claude (mock)', () => {
  it('a camada 7 usa o mock', async () => {
    const saida = await teste.perguntar('bruno', CASO_ESPECIFICO);
    expect(create).toHaveBeenCalledTimes(1);
    expect(saida.camada).toBe(7);
    expect(saida.respostas).toEqual([RESPOSTA_PADRAO.resposta]);
    expect(ids(saida)).toEqual(['va-admissao-valor']);
    expect(saida.llm).toMatchObject({ modo: 'claude', modelo: 'claude-haiku-5-5', tokensEntrada: 2000, tokensSaida: 300 });
  });

  it('o custo vem do usage', async () => {
    const saida = await teste.perguntar('bruno', CASO_ESPECIFICO);
    // 2000 × 1 + 300 × 5 + 1500 × 0,1 = 3650 US$ por milhão
    expect(saida.custo.llmUsd).toBeCloseTo(0.00365, 10);
    expect(saida.custo.llmUsd).toBeCloseTo(calcularCustoUsd(USO, PRECOS), 10);
    expect(orcamento.gastoHojeUsd()).toBeCloseTo(0.00365, 10);
  });

  it('itensUsados vazio vai para a camada 8', async () => {
    saidaFerramenta = { ...RESPOSTA_PADRAO, itensUsados: [] };
    const saida = await teste.perguntar('bruno', CASO_ESPECIFICO);
    expect(create).toHaveBeenCalledTimes(1);
    expect(saida.camada).toBe(8);
    expect(saida.llm.modo).toBe('claude');
  });

  it('erro do cliente cai no fallback roteirizado', async () => {
    falhar = true;
    const saida = await teste.perguntar('bruno', CASO_ESPECIFICO);
    expect(saida.camada).toBe(7);
    expect(saida.llm).toEqual({ modo: 'fallback' });
    expect(saida.custo.llmUsd).toBe(0);
    expect(ids(saida)).toContain('va-admissao-valor');
  });

  it('orçamento esgotado usa o roteirizado sem chamar o mock', async () => {
    orcamento.somar(5);
    const saida = await teste.perguntar('bruno', CASO_ESPECIFICO);
    expect(create).not.toHaveBeenCalled();
    expect(saida.llm.modo).toBe('orcamento-esgotado');
  });

  it('as mensagens de identificação não entram no histórico enviado à LLM', async () => {
    const { confirmacao } = buscarPerfil('bruno') as PerfilCadastrado;
    const sessaoId = await teste.identificar('bruno', 'bom dia');
    await teste.enviar('bruno', CASO_ESPECIFICO, sessaoId);

    expect(create).toHaveBeenCalledTimes(1);
    const params = (create.mock.calls[0] as unknown[])[0] as Anthropic.MessageCreateParamsNonStreaming;
    const prompt = JSON.stringify(params.messages);
    // As duas mensagens da identificação (a saudação e a confirmação) ficam omitidas
    expect(prompt.match(/\(dados de identificação omitidos\)/g)).toHaveLength(2);
    expect(prompt).not.toContain(confirmacao.nascimento);
    expect(prompt).not.toContain(confirmacao.nascimento.replaceAll('/', ''));
    expect(prompt).not.toMatch(new RegExp(`\\b${confirmacao.digitosCpf}\\b`));
  });

  it('pergunta sem item relevante não chama o mock', async () => {
    const saida = await teste.perguntar('bruno', 'como funciona o vale transporte intermunicipal?');
    expect(create).not.toHaveBeenCalled();
    expect(saida.camada).toBe(8);
  });
});
