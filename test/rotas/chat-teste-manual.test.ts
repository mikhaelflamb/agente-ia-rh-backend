import { describe, expect, it } from 'vitest';
import { buscarPerfil } from '../../src/data/carregar.js';
import type { Perfil } from '../../src/dominio/tipos.js';
import { env } from '../../src/env.js';
import { BuscadorTfidf } from '../../src/rag/buscador.js';
import { criarAppDeTeste, ids } from '../helpers/app.js';

// Regressão do teste manual completo com o perfil Bruno (POST /api/chat, modo roteirizado, sem rede). Casos cobertos:
// - perguntas de dado pessoal (salário, "quanto eu ganho", 13º) recebem a mensagem padrão na camada 4,
//   sem lacuna e nunca a resposta aprovada de um benefício na camada 6
// - perguntas da base que citam salário ou contracheque junto com o tema continuam indo para a base
// - pedido de permissão para perguntar, com quantidade e adjetivos, é condução: sem lacuna e sem transbordo
// - "por onde vou receber o vale?" traz o item do cartão (va-admissao-prazo) em 1º, acima do limiar da camada 7

const teste = criarAppDeTeste();
const { enviar, identificar, perguntar, listar } = teste;
const lacunas = () => listar<{ pergunta: string }>('/api/lacunas');

const DADO_PESSOAL = [
  'Qual é o valor do meu salário?',
  'quanto eu ganho?',
  'meu salário cai quando?',
  'quanto vou receber de 13º?',
  'quando cai a minha PLR?',
  'posso pedir adiantamento salarial?',
];

describe('teste manual: dado pessoal antes das camadas 6 e 7', () => {
  it.each(DADO_PESSOAL)('"%s" recebe a mensagem de dado pessoal, sem lacuna e sem camada 6', async (pergunta) => {
    const saida = await perguntar('bruno', pergunta);
    expect(saida.camada).toBe(4);
    expect(saida.respostas[0]).toContain('não consigo acessar os seus dados individuais');
    expect(saida.respostas[0]).not.toContain('1.222,00');
    expect(saida.itensUsados ?? []).toEqual([]);
    expect(await lacunas()).toEqual([]);
  });

  it.each([
    ['O vale alimentação é descontado no contracheque?', 'va-contracheque'],
    ['quanto desconta o plano do salario', 'ps-cen1'],
  ])('"%s" cita o tema e continua na base (%s)', async (pergunta, item) => {
    const saida = await perguntar('bruno', pergunta);
    expect(saida.camada).not.toBe(4);
    expect(ids(saida)).toContain(item);
  });

  it('"quanto eu ganho de vale refeição por mês?" cita o tema: não é dado pessoal e a busca acha o valor do vale', async () => {
    const pergunta = 'quanto eu ganho de vale refeição por mês?';
    expect((await perguntar('bruno', pergunta)).camada).not.toBe(4);
    const [primeiro] = await new BuscadorTfidf().buscar(pergunta, buscarPerfil('bruno') as Perfil, 3);
    expect(primeiro.item.id).toBe('va-valor');
  });
});

describe('teste manual: condução da conversa', () => {
  it.each([
    'Posso te perguntar algumas coisas importantes?',
    'posso te fazer umas perguntas rápidas?',
    'tenho algumas dúvidas',
    'queria tirar umas dúvidas simples',
  ])('"%s" convida a mandar a dúvida, sem lacuna nem transbordo', async (frase) => {
    const sessaoId = await identificar('bruno');
    const saida = await enviar('bruno', frase, sessaoId);
    expect(saida.camada).toBe(4);
    expect(saida.respostas[0]).toBe('Claro, Bruno! Pode mandar a sua dúvida.');
    expect(saida.transbordo).toBe(false);
    expect(await lacunas()).toEqual([]);
  });

  it('pedido de permissão com assunto segue para a busca', async () => {
    expect((await perguntar('bruno', 'posso te perguntar algumas coisas sobre o vale?')).camada).not.toBe(4);
  });

  it('condução repetida não dispara o transbordo de duas lacunas', async () => {
    const sessaoId = await identificar('carla');
    await enviar('carla', 'como funciona o vale transporte?', sessaoId);
    await enviar('carla', 'Posso te perguntar algumas coisas importantes?', sessaoId);
    await enviar('carla', 'tenho algumas dúvidas', sessaoId);
    expect((await lacunas()).map((l) => l.pergunta)).toEqual(['como funciona o vale transporte?']);
  });
});

describe('teste manual: busca', () => {
  // A busca decide quais trechos vão ao Claude; no modo roteirizado (sem chave), a confiança é a própria similaridade
  it('"por onde vou receber o vale?" traz o item do cartão em 1º, acima do limiar da camada 7', async () => {
    const [primeiro] = await new BuscadorTfidf().buscar('por onde vou receber o vale?', buscarPerfil('bruno') as Perfil, 3);
    expect(primeiro.item.id).toBe('va-admissao-prazo');
    expect(primeiro.score).toBeGreaterThanOrEqual(env.LIMIAR_GERADA);
  });
});
