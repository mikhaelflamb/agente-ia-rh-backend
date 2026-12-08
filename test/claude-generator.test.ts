import { describe, expect, it } from 'vitest';
import type { BaseMessage } from '@langchain/core/messages';
import { buscarPerfil, itens } from '../src/data/loader.js';
import { itensParaPerfil } from '../src/domain/audience-filter.js';
import type { PerfilCadastrado } from '../src/domain/types.js';
import { ranquear } from '../src/pipeline/search.js';
import { calcularCustoUsd, MAX_TOKENS_REESCRITA } from '../src/pipeline/claude-generator.js';
import { OrcamentoDiario } from '../src/pipeline/budget.js';
import { camada7Gerada } from '../src/pipeline/layers/layer7-generated.js';
import type { Contexto } from '../src/pipeline/context.js';
import { normalizarTexto } from '../src/pipeline/normalize.js';
import { obterOuCriarSessao } from '../src/pipeline/sessions.js';
import { MemoriaConversa } from '../src/rag/memory.js';
import { CUSTO_USO, CUSTO_USO_CURTO, montarGeradorFalso, PRECOS, USO } from './helpers/fake-chat.js';

// GeradorClaude com o ChatAnthropic do LangChain substituído por um modelo falso (sem rede)

const bruno = buscarPerfil('bruno') as PerfilCadastrado;
const pergunta = 'entrei dia 18, vou receber o vale cheio?';
const candidatos = ranquear(pergunta, itensParaPerfil(bruno, itens));

const valido = {
  resposta: 'Bruno, no mês da admissão o vale é proporcional.',
  tema: 'Vale Alimentação / Refeição',
  confianca: 0.9,
  itensUsados: ['va-admissao-valor'],
};

const comValido = { resposta: async () => valido };

/** Texto de todas as mensagens enviadas ao modelo numa chamada */
const textoDas = (mensagens: BaseMessage[]) => JSON.stringify(mensagens.map((mensagem) => mensagem.content));

describe('GeradorClaude', () => {
  it('monta o prompt sem CPF nem data de nascimento, com saída estruturada e cache no sistema', async () => {
    const { gerador, resposta, estruturados } = montarGeradorFalso(comValido);
    await gerador.gerar(pergunta, bruno, candidatos, [{ pergunta: 'oi', respostas: ['Olá, Bruno!'] }]);

    const [mensagens] = resposta.mock.calls[0];
    const texto = textoDas(mensagens);
    expect(texto).not.toContain(bruno.confirmacao.nascimento);
    expect(texto).not.toContain(bruno.confirmacao.digitosCpf);
    expect(texto).not.toContain('confirmacao');
    expect(texto).toContain('Bruno');
    expect(texto).toContain('va-admissao-valor');
    expect(texto).toContain(pergunta);
    expect(estruturados[0]).toEqual({ name: 'responder', includeRaw: true });
    expect(mensagens[0].content).toEqual([expect.objectContaining({ cache_control: { type: 'ephemeral' } })]);
    expect(JSON.stringify(mensagens[0].content)).toContain('SOMENTE com base nos trechos');
  });

  it('envia as últimas 4 trocas da conversa, com as respostas do bot', async () => {
    const { gerador, resposta } = montarGeradorFalso(comValido);
    const historico = Array.from({ length: 6 }, (_, i) => ({
      pergunta: `pergunta ${i}`,
      respostas: [`resposta do bot ${i}`],
    }));
    await gerador.gerar('Como falei, neste caso quanto eu receberia?', bruno, candidatos, historico, {
      resumo: 'O colaborador perguntou do vale.',
      perguntaReescrita: 'Fui admitido no dia 10, quanto recebo de vale no primeiro mês?',
    });

    const [mensagens] = resposta.mock.calls[0];
    const texto = textoDas(mensagens);
    for (const i of [2, 3, 4, 5]) {
      expect(texto).toContain(`Colaborador: pergunta ${i}`);
      expect(texto).toContain(`Assistente: resposta do bot ${i}`);
    }
    expect(texto).not.toContain('pergunta 1');
    expect(texto).toContain('O colaborador perguntou do vale.');
    expect(texto).toContain('Fui admitido no dia 10');
    expect(JSON.stringify(mensagens[0].content)).toContain('como falei');
  });

  it('retorno válido vira resposta', async () => {
    const { gerador } = montarGeradorFalso(comValido);
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.texto).toBe(valido.resposta);
    expect(resposta.confianca).toBe(0.9);
    expect(resposta.itensUsados.map((item) => item.id)).toEqual(['va-admissao-valor']);
    expect(resposta.llm).toMatchObject({
      modo: 'claude',
      tokensEntrada: 6500,
      tokensSaida: 250,
      tokensCacheLeitura: 1000,
      tokensCacheEscrita: 2000,
    });
  });

  it.each([
    ['vazio', []],
    ['com id que não foi enviado', ['va-admissao-valor', 'id-inexistente']],
  ])('itensUsados %s vira sem certeza (resposta sem base)', async (_caso, ids) => {
    const avisos: string[] = [];
    const { gerador } = montarGeradorFalso(
      { resposta: async () => ({ ...valido, itensUsados: ids }) },
      { registro: { warn: (mensagem) => avisos.push(mensagem) } },
    );
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.confianca).toBe(0);
    expect(avisos.some((aviso) => aviso.includes('resposta sem base'))).toBe(true);
  });

  it('a observação dos itens não vai no prompt', async () => {
    const plano = buscarPerfil('carla') as PerfilCadastrado;
    const itensPlano = ranquear('qual meu plano de saúde?', itensParaPerfil(plano, itens));
    expect(itensPlano[0].item.observacao).toBeTruthy();
    const { gerador, resposta } = montarGeradorFalso(comValido);
    await gerador.gerar('qual meu plano de saúde?', plano, itensPlano, []);
    const texto = textoDas(resposta.mock.calls[0][0]);
    expect(texto).toContain(itensPlano[0].item.id);
    expect(texto).not.toContain('observacao');
    expect(texto).not.toContain(itensPlano[0].item.observacao);
  });

  it('retorno inválido vira sem certeza', async () => {
    const { gerador } = montarGeradorFalso({ resposta: async () => ({ resposta: 'oi', confianca: 7 }) });
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.confianca).toBe(0);
    expect(resposta.llm.modo).toBe('claude');
    expect(resposta.custoUsd).toBeGreaterThan(0);
  });

  it('saída cortada pelo max_tokens vira sem certeza com aviso próprio', async () => {
    const avisos: string[] = [];
    const { gerador } = montarGeradorFalso(
      { resposta: async () => null, stopReason: 'max_tokens' },
      { registro: { warn: (mensagem) => avisos.push(mensagem) } },
    );
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.confianca).toBe(0);
    expect(avisos).toEqual([expect.stringContaining('max_tokens')]);
  });

  it('erro da API cai no fallback roteirizado', async () => {
    const { gerador } = montarGeradorFalso({
      resposta: async () => {
        throw Object.assign(new Error('limite de gasto atingido'), { status: 400 });
      },
    });
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.llm).toEqual({ modo: 'fallback' });
    expect(resposta.custoUsd).toBe(0);
    expect(resposta.texto).toContain(candidatos[0].item.respostaAprovada);
  });

  it('timeout cai no fallback roteirizado', async () => {
    const { gerador } = montarGeradorFalso(
      {
        resposta: (_mensagens, { signal }) =>
          new Promise((_resolver, rejeitar) => {
            signal?.addEventListener('abort', () => rejeitar(new Error('abortado')));
          }),
      },
      { timeoutMs: 20 },
    );
    const resposta = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(resposta.llm.modo).toBe('fallback');
  });

  it('limite por minuto cai no fallback sem chamar a API', async () => {
    const { gerador, resposta } = montarGeradorFalso(comValido, { limitePorMinuto: 1 });
    await gerador.gerar(pergunta, bruno, candidatos, []);
    const segunda = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(segunda.llm.modo).toBe('fallback');
    expect(resposta).toHaveBeenCalledTimes(1);
  });

  it('calcula o custo a partir do usage_metadata, descontando o cache da entrada', () => {
    expect(calcularCustoUsd(USO, PRECOS)).toBeCloseTo(CUSTO_USO, 10);
    expect(calcularCustoUsd(undefined, PRECOS)).toBe(0);
  });

  it('orçamento diário esgotado passa a usar o roteirizado até o dia seguinte', async () => {
    let agora = new Date('2026-10-21T15:00:00-03:00');
    const orcamento = new OrcamentoDiario(0.0005, () => agora);
    const { gerador, resposta } = montarGeradorFalso(comValido, { orcamento });

    const primeira = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(primeira.llm.modo).toBe('claude');
    expect(orcamento.gastoHojeUsd()).toBeCloseTo(CUSTO_USO, 10);

    const segunda = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(segunda.llm.modo).toBe('orcamento-esgotado');
    expect(resposta).toHaveBeenCalledTimes(1);

    // Meia-noite em Brasília zera o gasto
    agora = new Date('2026-10-22T00:01:00-03:00');
    const terceira = await gerador.gerar(pergunta, bruno, candidatos, []);
    expect(terceira.llm.modo).toBe('claude');
  });
});

describe('GeradorClaude: reescrita e resumo', () => {
  const historico = [{ pergunta: 'Entrei no dia 10. Quando vou receber o valor cheio?', respostas: ['No mês da admissão…'] }];

  it('reescreve com max_tokens 80, enviando o histórico e somando o custo', async () => {
    const orcamento = new OrcamentoDiario(0.5);
    const { gerador, texto, configs } = montarGeradorFalso(
      { texto: async () => 'Fui admitido no dia 10, quanto recebo de vale alimentação no primeiro mês?' },
      { orcamento },
    );
    const reescrita = await gerador.reescrever('Como falei, nesse caso quanto seria?', historico);

    expect(reescrita).toEqual({
      texto: 'Fui admitido no dia 10, quanto recebo de vale alimentação no primeiro mês?',
      custoUsd: expect.closeTo(CUSTO_USO_CURTO, 10),
    });
    expect(configs).toContainEqual({ maxTokens: MAX_TOKENS_REESCRITA });
    const enviado = textoDas(texto.mock.calls[0][0]);
    expect(enviado).toContain('Entrei no dia 10');
    expect(enviado).toContain('Como falei, nesse caso quanto seria?');
    expect(orcamento.gastoHojeUsd()).toBeCloseTo(CUSTO_USO_CURTO, 10);
  });

  it('reescrita respeita orçamento e falhas: devolve null', async () => {
    const orcamento = new OrcamentoDiario(0.5);
    orcamento.somar(1);
    const semOrcamento = montarGeradorFalso({}, { orcamento });
    expect(await semOrcamento.gerador.reescrever('e quanto custa isso?', historico)).toBeNull();
    expect(semOrcamento.texto).not.toHaveBeenCalled();

    const comErro = montarGeradorFalso({
      texto: async () => {
        throw new Error('falha');
      },
    });
    expect(await comErro.gerador.reescrever('e quanto custa isso?', historico)).toBeNull();
  });

  it('resume as trocas antigas junto com o resumo anterior', async () => {
    const { gerador, texto } = montarGeradorFalso({ texto: async () => 'Perguntou do vale na admissão.' });
    const resumo = await gerador.resumir(historico, 'Resumo anterior.');
    expect(resumo?.texto).toBe('Perguntou do vale na admissão.');
    const enviado = textoDas(texto.mock.calls[0][0]);
    expect(enviado).toContain('Resumo anterior.');
    expect(enviado).toContain('Entrei no dia 10');
  });
});

describe('GeradorClaude: dados pessoais do colaborador mascarados', () => {
  const CPF = '123.456.789-09';
  const TELEFONE = '(62) 99999-1234';
  const comDados = [{ pergunta: `meu cpf é ${CPF}, tel ${TELEFONE}`, respostas: ['Não preciso desses dados.'] }];

  it('na resposta: pergunta e histórico mascarados; o telefone do trecho da base fica intacto', async () => {
    const { gerador, resposta } = montarGeradorFalso(comValido);
    const [primeiro, ...demais] = candidatos;
    const comTelefoneDoRh = {
      ...primeiro,
      item: { ...primeiro.item, respostaAprovada: 'Fale com o DP no (62) 3333-4444.' },
    };
    await gerador.gerar(`nasci em 25/12/1980, cpf ${CPF}`, bruno, [comTelefoneDoRh, ...demais], comDados);

    const texto = textoDas(resposta.mock.calls[0][0]);
    expect(texto).not.toContain(CPF);
    expect(texto).not.toContain(TELEFONE);
    expect(texto).not.toContain('25/12/1980');
    expect(texto).toContain('[CPF]');
    expect(texto).toContain('[TELEFONE]');
    expect(texto).toContain('[DATA]');
    expect(texto).toContain('(62) 3333-4444');
  });

  it('na reescrita e no resumo, o texto do colaborador vai mascarado', async () => {
    const { gerador, texto } = montarGeradorFalso({ texto: async () => 'ok' });
    await gerador.reescrever(`e o meu ${TELEFONE}?`, comDados);
    await gerador.resumir(comDados);

    for (const [mensagens] of texto.mock.calls) {
      const enviado = textoDas(mensagens);
      expect(enviado).not.toContain(CPF);
      expect(enviado).not.toContain(TELEFONE);
      expect(enviado).toContain('[TELEFONE]');
    }
    expect(texto).toHaveBeenCalledTimes(2);
  });

  it('pergunta sem dado pessoal vai sem alteração', async () => {
    const { gerador, resposta } = montarGeradorFalso(comValido);
    await gerador.gerar('o VA é R$ 600? quantos dias de férias tenho?', bruno, candidatos, []);
    expect(textoDas(resposta.mock.calls[0][0])).toContain('o VA é R$ 600? quantos dias de férias tenho?');
  });
});

describe('camada 7 restrita à base', () => {
  function contextoPara(mensagem: string, gerador: Contexto['gerador']): Contexto {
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
      memoria: new MemoriaConversa(),
      rankingComContexto: false,
      custoLlmUsd: 0,
      chamadas: [],
    };
  }

  it('pergunta sem item relevante não chama o Claude e segue para a camada 8', async () => {
    const { gerador, resposta } = montarGeradorFalso(comValido);
    const resultado = await camada7Gerada(contextoPara('como funciona o vale transporte intermunicipal?', gerador));
    expect(resultado).toBeNull();
    expect(resposta).toHaveBeenCalledTimes(0);
  });

  it('resposta com itensUsados vazio segue para a camada 8', async () => {
    const { gerador, resposta } = montarGeradorFalso({ resposta: async () => ({ ...valido, itensUsados: [] }) });
    expect(await camada7Gerada(contextoPara(pergunta, gerador))).toBeNull();
    expect(resposta).toHaveBeenCalledTimes(1);
  });
});
