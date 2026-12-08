import { describe, expect, it } from 'vitest';
import { buscarPerfil, itens } from '../src/data/loader.js';
import type { PerfilCadastrado } from '../src/domain/types.js';
import { camada6Aprovadas } from '../src/pipeline/layers/layer6-approved.js';
import type { Contexto } from '../src/pipeline/context.js';
import { mencionaTema } from '../src/pipeline/conversation.js';
import { GeradorRoteirizado } from '../src/pipeline/generator.js';
import { normalizarTexto } from '../src/pipeline/normalize.js';
import { limparControlePerfis } from '../src/pipeline/employee-control.js';
import { MENSAGEM_OMITIDA, processarMensagem, type SaidaChat } from '../src/pipeline/pipeline.js';
import { obterOuCriarSessao } from '../src/pipeline/sessions.js';
import { ConversationMemory } from '../src/rag/memory.js';
import { camposDoLog } from '../src/routes/chat.js';

// Trava de tema da camada 6 e campos do log do chat

const bruno = buscarPerfil('bruno') as PerfilCadastrado;
const vaValor = itens.find((item) => item.id === 'va-valor')!;

/** Contexto com o item do valor do vale em 1º lugar e similaridade máxima */
function contextoPara(mensagem: string): Contexto {
  const sessao = obterOuCriarSessao(bruno.id);
  sessao.estado = 'identificado';
  return {
    perfil: bruno,
    sessao,
    mensagem,
    texto: normalizarTexto(mensagem),
    semNome: false,
    mensagensNoMinuto: 1,
    gerador: new GeradorRoteirizado(),
    ranking: async () => [{ item: vaValor, similaridade: 1 }],
    limiares: { approved: 0.55, generated: 0.25 },
    memoria: new ConversationMemory(),
    rankingComContexto: false,
    custoLlmUsd: 0,
    chamadas: [],
  };
}

describe('camada 6: trava de tema', () => {
  it('sem o tema do item na pergunta, não há resposta pronta e o item vai como principal para a camada 7', async () => {
    const contexto = contextoPara('Qual é o valor do meu salário?');
    expect(await camada6Aprovadas(contexto)).toBeNull();
    expect(contexto.principal?.id).toBe('va-valor');
  });

  it('com o tema do item na pergunta, devolve a resposta aprovada', async () => {
    const resultado = await camada6Aprovadas(contextoPara('qual o valor do vale?'));
    expect(resultado?.itensUsados?.map((item) => item.id)).toEqual(['va-valor']);
  });

  it.each([
    ['qual o valor do vale?', 'Vale Alimentação / Refeição', true],
    ['quanto cai no vr', 'Vale Alimentação / Refeição', true],
    ['qual o valor do meu salario', 'Vale Alimentação / Refeição', false],
    ['qual meu convenio medico', 'Plano de Saúde', true],
    ['qual meu convenio medico', 'Vale Alimentação / Refeição', false],
    ['valeu', 'Vale Alimentação / Refeição', false],
    ['qualquer coisa', 'Vale Transporte', true],
  ])('"%s" cita o tema "%s": %s', (texto, tema, esperado) => {
    expect(mencionaTema(normalizarTexto(texto), tema)).toBe(esperado);
  });
});

describe('log do chat', () => {
  const saida = (camada: number) =>
    ({
      camada,
      custo: { mensagensBot: 1, llmUsd: camada === 7 ? 0.0006 : 0 },
      llm: { modo: 'claude', modelo: 'claude-haiku-5-5', tokensEntrada: 100, tokensSaida: 20 },
    }) as unknown as SaidaChat;

  it('fora da camada 7, modoLlm é "nao-usada" e não há tokens', () => {
    const campos = camposDoLog('bruno', 'qual o valor do vale?', saida(6), 12);
    expect(campos).toMatchObject({ camada: 6, modoLlm: 'nao-usada', custoUsd: 0 });
    expect(campos).not.toHaveProperty('tokensEntrada');
  });

  it('na camada 7, registra o modo e os tokens; o trecho da mensagem fica limitado a 40 caracteres', () => {
    const campos = camposDoLog('bruno', 'x'.repeat(60), saida(7), 900);
    expect(campos).toMatchObject({ camada: 7, modoLlm: 'claude', tokensEntrada: 100, tokensSaida: 20 });
    expect(campos.trecho).toHaveLength(40);
  });

  it('mensagem de identificação não vai para o log', () => {
    const identificacao = { ...saida(2), mensagemDeIdentificacao: true } as SaidaChat;
    const campos = camposDoLog('bruno', '25/12/1980, 456', identificacao, 5);
    expect(campos.trecho).toBe(MENSAGEM_OMITIDA);
  });

  it('confirmação com dúvida pendente também fica fora do log, mesmo terminando em outra camada', async () => {
    limparControlePerfis();
    const { sessaoId } = await processarMensagem({ perfilId: 'bruno', mensagem: 'qual o valor do vale?' });
    const { nascimento, digitosCpf } = bruno.confirmacao;
    const confirmacao = `${nascimento}, ${digitosCpf}`;
    const resposta = await processarMensagem({ perfilId: 'bruno', mensagem: confirmacao, sessaoId });

    expect(resposta.camada).not.toBe(2);
    expect(resposta.mensagemDeIdentificacao).toBe(true);
    const campos = camposDoLog('bruno', confirmacao, resposta, 5);
    expect(campos.trecho).toBe(MENSAGEM_OMITIDA);
    expect(JSON.stringify(campos)).not.toContain(nascimento);
  });

  it('numa pergunta comum, CPF e telefone saem mascarados no trecho', () => {
    const campos = camposDoLog('bruno', 'cpf 123.456.789-09 tel (62) 99999-1234', saida(6), 5);
    expect(campos.trecho).toBe('cpf [CPF] tel [TELEFONE]');
  });
});
