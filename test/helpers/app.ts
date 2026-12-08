import type { FastifyInstance, InjectOptions } from 'fastify';
import { afterAll, beforeAll, beforeEach, expect } from 'vitest';
import { buildApp } from '../../src/app.js';
import { ArmazenamentoMemoria } from '../../src/storage/memory-storage.js';
import { buscarPerfil } from '../../src/data/loader.js';
import { limparControlePerfis } from '../../src/pipeline/employee-control.js';
import type { GeradorResposta } from '../../src/pipeline/generator.js';
import { orcamentoDiario } from '../../src/pipeline/generator.js';
import type { SaidaChat } from '../../src/pipeline/pipeline.js';
import { limparRegistros } from '../../src/pipeline/records.js';
import { limparSessoes } from '../../src/pipeline/sessions.js';

// App de teste: um por arquivo, com sessões, alertas, lacunas, bloqueios e orçamento zerados antes de cada teste.
// Tudo via app.inject(): sem servidor, sem porta, sem rede e sem gravar o estado em disco (armazenamento em memória).

export interface OpcoesAppTeste {
  /** Gerador da camada 7 (ex.: GeradorClaude com cliente mockado); sem ele, o roteirizado */
  gerador?: GeradorResposta;
}

/** Data de nascimento e dígitos do CPF certos do perfil, lidos de employees.json */
export function confirmacaoCerta(perfilId: string): string {
  const perfil = buscarPerfil(perfilId);
  if (!perfil?.cadastrado) throw new Error(`Perfil "${perfilId}" não é cadastrado`);
  return `${perfil.confirmacao.nascimento}, ${perfil.confirmacao.digitosCpf}`;
}

export function criarAppDeTeste(opcoes: OpcoesAppTeste = {}) {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp({ logger: false, gerador: opcoes.gerador, armazenamento: new ArmazenamentoMemoria() });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    limparSessoes();
    limparRegistros();
    limparControlePerfis();
    orcamentoDiario.zerar();
  });

  const requisitar = (opcoesInject: InjectOptions) => app.inject(opcoesInject);

  async function enviar(perfilId: string, mensagem: string, sessaoId?: string): Promise<SaidaChat> {
    const resposta = await requisitar({ method: 'POST', url: '/api/chat', payload: { perfilId, mensagem, sessaoId } });
    expect(resposta.statusCode).toBe(200);
    return resposta.json() as SaidaChat;
  }

  /** Envia uma dúvida e a confirmação certa; devolve o sessaoId já identificado */
  async function identificar(perfilId: string, pergunta = 'oi'): Promise<string> {
    const { sessaoId } = await enviar(perfilId, pergunta);
    const confirmacao = await enviar(perfilId, confirmacaoCerta(perfilId), sessaoId);
    expect(confirmacao.estadoSessao).toBe('identificado');
    return sessaoId;
  }

  async function perguntar(perfilId: string, mensagem: string): Promise<SaidaChat> {
    return enviar(perfilId, mensagem, await identificar(perfilId));
  }

  async function listar<T>(url: string): Promise<T[]> {
    return (await requisitar({ method: 'GET', url })).json() as T[];
  }

  return {
    get app() {
      return app;
    },
    requisitar,
    enviar,
    identificar,
    perguntar,
    listar,
  };
}

/** Ids dos itens usados na resposta */
export const ids = (saida: SaidaChat) => (saida.itensUsados ?? []).map((item) => item.id);
