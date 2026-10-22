import { describe, expect, it, vi } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import { buscarPerfil, itens } from '../src/data/carregar.js';
import { itensParaPerfil } from '../src/dominio/filtro.js';
import type { PerfilCadastrado } from '../src/dominio/tipos.js';
import { ranquear } from '../src/esteira/busca.js';
import { calcularCustoUsd, GeradorClaude, type OpcoesClaude } from '../src/esteira/gerador-claude.js';
import { OrcamentoDiario } from '../src/esteira/orcamento.js';
import { camada7Gerada } from '../src/esteira/camadas/camada7-gerada.js';
import type { Contexto } from '../src/esteira/contexto.js';
import { normalizarTexto } from '../src/esteira/normalizar.js';
import { obterOuCriarSessao } from '../src/esteira/sessoes.js';

const PRECOS = { entrada: 0.1, saida: 0.5, cacheLeitura: 0.01, cacheEscrita: 0.125 };

const bruno = buscarPerfil('bruno') as PerfilCadastrado;
const pergunta = 'entrei dia 18, vou receber o vale cheio?';
const candidatos = ranquear(pergunta, itensParaPerfil(bruno, itens));

const USO = {
  input_tokens: 3500,
  output_tokens: 250,
  cache_read_input_tokens: 1000,
  cache_creation_input_tokens: 2000,
} as Anthropic.Usage;

function mensagemComFerramenta(input: unknown): Anthropic.Message {
  return {
    model: 'claude-haiku-5-5',
    usage: USO,
    content: [{ type: 'tool_use', id: 'toolu_1', name: 'responder', input }],
  } as unknown as Anthropic.Message;
}

function montar(create: (...args: unknown[]) => Promise<unknown>, extras: Partial<OpcoesClaude> = {}) {
  const mock = vi.fn(create);
  const gerador = new GeradorClaude({
    cliente: { messages: { create: mock } } as unknown as OpcoesClaude['cliente'],
    modelo: 'claude-haiku-5-5',
    maxTokens: 400,
    timeoutMs: 1000,
    limitePorMinuto: 20,
    precos: PRECOS,
    orcamento: new OrcamentoDiario(0.5),
    registro: { warn: () => {} },
    ...extras,
  });
  return { gerador, mock };
}

const valido = {
  resposta: 'Bruno, no mês da admissão o vale é proporcional.',
  tema: 'Vale Alimentação / Refeição',
  confianca: 0.9,
  itensUsados: ['va-admissao-valor'],
};

describe('GeradorClaude', () => {
  it('monta o prompt sem CPF nem data de nascimento', async () => {
    const { gerador, mock } = montar(async () => mensagemComFerramenta(valido));
    await gerador.gerar(pergunta, bruno, candidatos, [{ pergunta: 'oi', respostas: ['Olá, Bruno!'] }]);

    const params = mock.mock.calls[0][0] as Anthropic.MessageCreateParamsNonStreaming;
    const texto = JSON.stringify(params.messages);
    expect(texto).not.toContain(bruno.confirmacao.nascimento);
    expect(texto).not.toContain(bruno.confirmacao.digitosCpf);
    expect(texto).not.toContain('confirmacao');
    expect(texto).toContain('Bruno');
    expect(texto).toContain('va-admissao-valor');
    expect(texto).toContain(pergunta);
    expect(params.tool_choice).toEqual({ type: 'tool', name: 'responder' });
    expect(params.system).toEqual([expect.objectContaining({ cache_control: { type: 'ephemeral' } })]);
  });

  it('envia as últimas 4 trocas da conversa, com as respostas do bot', async () => {
    const { gerador, mock } = montar(async () => mensagemComFerramenta(valido));
    const historico = Array.from({ length: 6 }, (_, i) => ({
      pergunta: `pergunta ${i}`,
      respostas: [`resposta do bot ${i}`],
    }));
    await gerador.gerar('Como falei, neste caso quanto eu receberia?', bruno, candidatos, historico);

    const params = mock.mock.calls[0][0] as Anthropic.MessageCreateParamsNonStreaming;
    const texto = JSON.stringify(params.messages);
    for (const i of [2, 3, 4, 5]) {
      expect(texto).toContain(`Colaborador: pergunta ${i}`);
      expect(texto).toContain(`Assistente: resposta do bot ${i}`);
    }
    expect(texto).not.toContain('pergunta 1');
    expect(JSON.stringify(params.system)).toContain('como falei');
  });

  it('retorno válido vira resposta', async () => {
    const { gerador } = montar(async () => mensagemComFerramenta(valido));
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.texto).toBe(valido.resposta);
    expect(resposta.confianca).toBe(0.9);
    expect(resposta.itensUsados.map((item) => item.id)).toEqual(['va-admissao-valor']);
    expect(resposta.llm).toMatchObject({ modo: 'claude', tokensEntrada: 3500, tokensSaida: 250 });
  });

  it.each([
    ['vazio', []],
    ['com id que não foi enviado', ['va-admissao-valor', 'id-inexistente']],
  ])('itensUsados %s vira sem certeza (resposta sem base)', async (_caso, ids) => {
    const avisos: string[] = [];
    const { gerador } = montar(async () => mensagemComFerramenta({ ...valido, itensUsados: ids }), {
      registro: { warn: (mensagem) => avisos.push(mensagem) },
    });
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.confianca).toBe(0);
    expect(avisos.some((aviso) => aviso.includes('resposta sem base'))).toBe(true);
  });

  it('a observação dos itens não vai no prompt', async () => {
    const plano = buscarPerfil('carla') as PerfilCadastrado;
    const itensPlano = ranquear('qual meu plano de saúde?', itensParaPerfil(plano, itens));
    expect(itensPlano[0].item.observacao).toBeTruthy();
    const { gerador, mock } = montar(async () => mensagemComFerramenta(valido));
    await gerador.gerar('qual meu plano de saúde?', plano, itensPlano, []);
    const params = mock.mock.calls[0][0] as Anthropic.MessageCreateParamsNonStreaming;
    const texto = JSON.stringify(params);
    expect(texto).toContain(itensPlano[0].item.id);
    expect(texto).not.toContain('observacao');
    expect(texto).not.toContain(itensPlano[0].item.observacao);
  });

  it('retorno inválido vira sem certeza', async () => {
    const { gerador } = montar(async () => mensagemComFerramenta({ resposta: 'oi', confianca: 7 }));
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.confianca).toBe(0);
    expect(resposta.llm.modo).toBe('claude');
    expect(resposta.custoUsd).toBeGreaterThan(0);
  });

  it('erro da API cai no fallback roteirizado', async () => {
    const { gerador } = montar(async () => {
      throw Object.assign(new Error('limite de gasto atingido'), { status: 400 });
    });
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.llm).toEqual({ modo: 'fallback' });
    expect(resposta.custoUsd).toBe(0);
    expect(resposta.texto).toContain(candidatos[0].item.respostaAprovada);
  });

  it('timeout cai no fallback roteirizado', async () => {
    const { gerador } = montar(
      (_params, opcoes) =>
        new Promise((_resolver, rejeitar) => {
          (opcoes as { signal: AbortSignal }).signal.addEventListener('abort', () =>
            rejeitar(new Error('abortado')),
          );
        }),
      { timeoutMs: 20 },
    );
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.llm.modo).toBe('fallback');
  });

  it('limite por minuto cai no fallback sem chamar a API', async () => {
    const { gerador, mock } = montar(async () => mensagemComFerramenta(valido), { limitePorMinuto: 1 });
    await gerador.gerar(pergunta, bruno, candidatos, []);
    const segunda = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(segunda.llm.modo).toBe('fallback');
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('calcula o custo a partir do usage', () => {
    // 3500 × 0,10 + 250 × 0,50 + 1000 × 0,01 + 2000 × 0,125 = 735 US$ por milhão
    expect(calcularCustoUsd(USO, PRECOS)).toBeCloseTo(0.000735, 10);
  });

  it('orçamento diário esgotado passa a usar o roteirizado até o dia seguinte', async () => {
    let agora = new Date('2026-10-21T15:00:00-03:00');
    const orcamento = new OrcamentoDiario(0.0005, () => agora);
    const { gerador, mock } = montar(async () => mensagemComFerramenta(valido), { orcamento });

    const primeira = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(primeira.llm.modo).toBe('claude');
    expect(orcamento.gastoHojeUsd()).toBeCloseTo(0.000735, 10);

    const segunda = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(segunda.llm.modo).toBe('orcamento-esgotado');
    expect(mock).toHaveBeenCalledTimes(1);

    // Meia-noite em Brasília zera o gasto
    agora = new Date('2026-10-22T00:01:00-03:00');
    const terceira = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(terceira.llm.modo).toBe('claude');
  });
});

describe('camada 7 restrita à base', () => {
  function contextoPara(mensagem: string, gerador: GeradorClaude): Contexto {
    const sessao = obterOuCriarSessao(bruno.id);
    sessao.estado = 'identificado';
    return {
      perfil: bruno,
      sessao,
      mensagem,
      texto: normalizarTexto(mensagem),
      semNome: false,
      mensagensNoMinuto: 1,
      gerador,
      ranking: async () => ranquear(mensagem, itensParaPerfil(bruno, itens)),
      limiares: { aprovada: 0.55, gerada: 0.25 },
      rankingComContexto: false,
      custoLlmUsd: 0,
    };
  }

  it('pergunta sem item relevante não chama o Claude e segue para a camada 8', async () => {
    const { gerador, mock } = montar(async () => mensagemComFerramenta(valido));
    const resultado = await camada7Gerada(contextoPara('como funciona o vale transporte intermunicipal?', gerador));
    expect(resultado).toBeNull();
    expect(mock).toHaveBeenCalledTimes(0);
  });

  it('resposta com itensUsados vazio segue para a camada 8', async () => {
    const { gerador, mock } = montar(async () => mensagemComFerramenta({ ...valido, itensUsados: [] }));
    expect(await camada7Gerada(contextoPara(pergunta, gerador))).toBeNull();
    expect(mock).toHaveBeenCalledTimes(1);
  });
});
