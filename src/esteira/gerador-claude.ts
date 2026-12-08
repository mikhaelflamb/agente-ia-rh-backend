import type { BaseMessage } from '@langchain/core/messages';
import { AIMessage, HumanMessage, SystemMessage, type UsageMetadata } from '@langchain/core/messages';
import { z } from 'zod';
import type { PerfilCadastrado } from '../dominio/tipos.js';
import { env } from '../env.js';
import type { ItemRelevante } from './busca.js';
import { TEMAS_SEM_LACUNA } from './conversa.js';
import {
  GeradorRoteirizado,
  type GeradorResposta,
  type InfoLlm,
  type ModoLlm,
  type OpcoesGeracao,
  type RespostaAuxiliar,
  type RespostaGerada,
} from './gerador.js';
import type { OrcamentoDiario } from './orcamento.js';
import { PROMPT_REESCRITA, PROMPT_RESUMO, PROMPT_SISTEMA } from './prompt-sistema.js';
import type { Troca } from './sessoes.js';
import { mascararDadosPessoais } from '../seguranca/mascarar.js';

/** US$ por milhão de tokens */
export interface PrecosLlm {
  entrada: number;
  saida: number;
  cacheLeitura: number;
  cacheEscrita: number;
}

export interface Registro {
  warn(mensagem: string): void;
}

/** Opções de chamada do LangChain que usamos (o sinal do timeout) */
interface OpcoesChamada {
  signal?: AbortSignal;
}

/** Saída de withStructuredOutput com includeRaw: a mensagem bruta (com usage_metadata) e o objeto lido */
interface SaidaEstruturada {
  raw: BaseMessage;
  parsed: unknown;
}

/** Só o que usamos do ChatAnthropic (facilita o mock nos testes) */
export interface ModeloChat {
  invoke(mensagens: BaseMessage[], opcoes?: OpcoesChamada): Promise<BaseMessage>;
  withStructuredOutput(
    schema: typeof saidaFerramenta,
    config: { name: string; includeRaw: true },
  ): { invoke(mensagens: BaseMessage[], opcoes?: OpcoesChamada): Promise<SaidaEstruturada> };
}

/** Cria o modelo de chat com os limites de cada uso (resposta, reescrita, resumo) */
// Sem temperature: o claude-haiku-5-5 recusa o parâmetro ("temperature is deprecated for this model")
export type CriarModeloChat = (config: { maxTokens: number }) => ModeloChat;

export interface OpcoesClaude {
  criarModelo: CriarModeloChat;
  modelo: string;
  maxTokens: number;
  timeoutMs: number;
  limitePorMinuto: number;
  precos: PrecosLlm;
  orcamento: OrcamentoDiario;
  registro?: Registro;
}

const MAX_TROCAS = 4;
const JANELA_MS = 60 * 1000;
export const MAX_TOKENS_REESCRITA = 80;
export const MAX_TOKENS_RESUMO = 150;

export const saidaFerramenta = z.object({
  resposta: z.string().min(1).describe('Mensagem de WhatsApp para o colaborador'),
  tema: z.string().describe('Tema da base ao qual a pergunta pertence'),
  confianca: z.number().min(0).max(1).describe('De 0 a 1, o quanto os trechos sustentam a resposta'),
  itensUsados: z.array(z.string()).describe('Ids dos trechos usados'),
});

/** Custo em US$ a partir do usage_metadata do LangChain (input_tokens já inclui os tokens de cache) */
export function calcularCustoUsd(uso: UsageMetadata | undefined, precos: PrecosLlm): number {
  if (!uso) return 0;
  const cacheLeitura = uso.input_token_details?.cache_read ?? 0;
  const cacheEscrita = uso.input_token_details?.cache_creation ?? 0;
  const entrada = Math.max(0, uso.input_tokens - cacheLeitura - cacheEscrita);
  const tokens =
    entrada * precos.entrada +
    uso.output_tokens * precos.saida +
    cacheLeitura * precos.cacheLeitura +
    cacheEscrita * precos.cacheEscrita;
  return tokens / 1_000_000;
}

// Só o texto do colaborador é mascarado: as respostas do bot e os trechos da base têm telefones do RH que o Claude precisa citar
function formatarConversa(historico: Troca[]): string {
  return historico
    .map((troca) => `Colaborador: ${mascararDadosPessoais(troca.pergunta)}\nAssistente: ${troca.respostas.join(' ')}`)
    .join('\n');
}

/** Trechos que vão para o Claude: os mais próximos ou, na lista de benefícios, um por tema (todos) */
function trechosEnviados(itens: ItemRelevante[], opcoes: OpcoesGeracao): ItemRelevante[] {
  return opcoes.listaBeneficios ? itens : itens.slice(0, env.MAX_TRECHOS);
}

/** Mensagem do usuário: perfil resumido (sem dados de confirmação), trechos, conversa e pergunta */
export function montarMensagem(
  pergunta: string,
  perfil: PerfilCadastrado,
  itens: ItemRelevante[],
  historico: Troca[],
  opcoes: OpcoesGeracao = {},
): string {
  const perfilResumido = [
    `Primeiro nome: ${perfil.primeiroNome}`,
    `Cargo: ${perfil.cargo}`,
    `Nível: ${perfil.nivel}`,
    `Contrato: ${perfil.contrato}`,
    `Área: ${perfil.area}`,
    `Unidade: ${perfil.unidade}`,
  ].join('\n');

  const trechos = trechosEnviados(itens, opcoes)
    .map(
      ({ item }) =>
        `[${item.id}] Tema: ${item.tema}\nPergunta: ${item.perguntaPrincipal}\nResposta aprovada: ${item.respostaAprovada}`,
    )
    .join('\n\n');

  const conversa = formatarConversa(historico.slice(-MAX_TROCAS));

  return [
    `<perfil>\n${perfilResumido}\n</perfil>`,
    `<trechos>\n${trechos || '(nenhum trecho encontrado)'}\n</trechos>`,
    ...(opcoes.resumo ? [`<resumo_da_conversa>\n${opcoes.resumo}\n</resumo_da_conversa>`] : []),
    `<conversa>\n${conversa || '(início da conversa)'}\n</conversa>`,
    `<pergunta>\n${mascararDadosPessoais(pergunta)}\n</pergunta>`,
    // A pergunta completa, reescrita a partir do histórico, ajuda a entender continuações
    ...(opcoes.perguntaReescrita && opcoes.perguntaReescrita !== pergunta
      ? [`<pergunta_reescrita>\n${opcoes.perguntaReescrita}\n</pergunta_reescrita>`]
      : []),
    ...(opcoes.listaBeneficios
      ? [
          '<instrucao>\nA pessoa pediu a lista dos benefícios. Há um trecho por tema que a base tem para ela: cite cada tema com um resumo de 1 linha, use todos os trechos e diga que a lista completa é confirmada com o Departamento Pessoal.\n</instrucao>',
        ]
      : []),
    // A confirmação dos dados vai no mesmo balão e já chama a pessoa pelo nome
    ...(opcoes.semNome
      ? [
          `<instrucao>\nA resposta vai logo depois de "Obrigado, ${perfil.primeiroNome}! Dados confirmados." na mesma mensagem: não comece com o nome nem com saudação.\n</instrucao>`,
        ]
      : []),
  ].join('\n\n');
}

function descreverErro(erro: unknown): string {
  // Só o tipo e o status: a mensagem não é registrada, para nunca arriscar expor a chave
  if (erro instanceof Error) {
    const status = (erro as { status?: unknown }).status;
    return status ? `${erro.name} (status ${String(status)})` : erro.name;
  }
  return 'erro desconhecido';
}

function textoDe(mensagem: BaseMessage): string {
  return typeof mensagem.content === 'string'
    ? mensagem.content
    : mensagem.content
        .map((bloco) => ('text' in bloco && typeof bloco.text === 'string' ? bloco.text : ''))
        .join('');
}

const usoDe = (mensagem: BaseMessage) => (AIMessage.isInstance(mensagem) ? mensagem.usage_metadata : undefined);

export class GeradorClaude implements GeradorResposta {
  readonly modo = 'claude';
  private readonly roteirizado: GeradorResposta = new GeradorRoteirizado();
  private readonly chamadasRecentes: number[] = [];
  private readonly registro: Registro;
  private readonly modeloResposta: ModeloChat;
  private readonly modeloReescrita: ModeloChat;
  private readonly modeloResumo: ModeloChat;

  constructor(private readonly opcoes: OpcoesClaude) {
    this.registro = opcoes.registro ?? { warn: (mensagem) => console.warn(mensagem) };
    this.modeloResposta = opcoes.criarModelo({ maxTokens: opcoes.maxTokens });
    this.modeloReescrita = opcoes.criarModelo({ maxTokens: MAX_TOKENS_REESCRITA });
    this.modeloResumo = opcoes.criarModelo({ maxTokens: MAX_TOKENS_RESUMO });
  }

  private async usarRoteirizado(
    modo: ModoLlm,
    motivo: string,
    ...args: Parameters<GeradorResposta['gerar']>
  ): Promise<RespostaGerada> {
    this.registro.warn(`[camada 7] ${motivo}; usando o gerador roteirizado`);
    const resposta = await this.roteirizado.gerar(...args);
    return { ...resposta, llm: { modo } };
  }

  private dentroDoLimite(): boolean {
    const agora = Date.now();
    while (this.chamadasRecentes.length && agora - this.chamadasRecentes[0] >= JANELA_MS) {
      this.chamadasRecentes.shift();
    }
    if (this.chamadasRecentes.length >= this.opcoes.limitePorMinuto) return false;
    this.chamadasRecentes.push(agora);
    return true;
  }

  /** Orçamento, limite por minuto e timeout valem para toda chamada ao Claude */
  private async chamar<T>(
    descricao: string,
    executar: (signal: AbortSignal) => Promise<T>,
  ): Promise<{ ok: true; valor: T } | { ok: false; modo: ModoLlm; motivo: string }> {
    if (this.opcoes.orcamento.esgotado()) {
      return { ok: false, modo: 'orcamento-esgotado', motivo: 'Orçamento diário do Claude esgotado' };
    }
    if (!this.dentroDoLimite()) {
      return { ok: false, modo: 'fallback', motivo: 'Limite de chamadas por minuto ao Claude atingido' };
    }
    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(), this.opcoes.timeoutMs);
    try {
      return { ok: true, valor: await executar(controle.signal) };
    } catch (erro) {
      const motivo = controle.signal.aborted
        ? `Claude não respondeu em ${this.opcoes.timeoutMs} ms (${descricao})`
        : `Falha na chamada ao Claude (${descricao}): ${descreverErro(erro)}`;
      return { ok: false, modo: 'fallback', motivo };
    } finally {
      clearTimeout(relogio);
    }
  }

  private custo(uso: UsageMetadata | undefined): number {
    const custoUsd = calcularCustoUsd(uso, this.opcoes.precos);
    this.opcoes.orcamento.somar(custoUsd);
    return custoUsd;
  }

  /** Chamada curta de texto (reescrita ou resumo); null quando não dá para chamar o Claude */
  private async auxiliar(
    descricao: string,
    modelo: ModeloChat,
    sistema: string,
    conteudo: string,
  ): Promise<RespostaAuxiliar | null> {
    const chamada = await this.chamar(descricao, (signal) =>
      modelo.invoke([new SystemMessage(sistema), new HumanMessage(conteudo)], { signal }),
    );
    if (!chamada.ok) {
      this.registro.warn(`[camada 7] ${chamada.motivo}; sem ${descricao}`);
      return null;
    }
    const custoUsd = this.custo(usoDe(chamada.valor));
    return { texto: textoDe(chamada.valor).trim(), custoUsd };
  }

  /** Transforma histórico + mensagem numa pergunta completa e independente, para a busca */
  async reescrever(mensagem: string, historico: Troca[], resumo?: string): Promise<RespostaAuxiliar | null> {
    const conteudo = [
      ...(resumo ? [`<resumo_da_conversa>\n${resumo}\n</resumo_da_conversa>`] : []),
      `<conversa>\n${formatarConversa(historico.slice(-MAX_TROCAS)) || '(início da conversa)'}\n</conversa>`,
      `<mensagem>\n${mascararDadosPessoais(mensagem)}\n</mensagem>`,
    ].join('\n\n');
    return this.auxiliar('reescrita', this.modeloReescrita, PROMPT_REESCRITA, conteudo);
  }

  /** Resume as trocas que saíram da janela da memória, junto com o resumo anterior */
  async resumir(trocas: Troca[], resumoAnterior?: string): Promise<RespostaAuxiliar | null> {
    const conteudo = [
      ...(resumoAnterior ? [`<resumo_anterior>\n${resumoAnterior}\n</resumo_anterior>`] : []),
      `<trocas>\n${formatarConversa(trocas)}\n</trocas>`,
    ].join('\n\n');
    return this.auxiliar('resumo', this.modeloResumo, PROMPT_RESUMO, conteudo);
  }

  async gerar(
    pergunta: string,
    perfil: PerfilCadastrado,
    itens: ItemRelevante[],
    historico: Troca[],
    opcoes: OpcoesGeracao = {},
  ): Promise<RespostaGerada> {
    const args = [pergunta, perfil, itens, historico, opcoes] as const;
    const estruturado = this.modeloResposta.withStructuredOutput(saidaFerramenta, { name: 'responder', includeRaw: true });
    const mensagensPrompt = [
      // Prompt de sistema fixo, com cache
      new SystemMessage({
        content: [{ type: 'text', text: PROMPT_SISTEMA, cache_control: { type: 'ephemeral' } }],
      }),
      new HumanMessage(montarMensagem(pergunta, perfil, itens, historico, opcoes)),
    ];

    const chamada = await this.chamar('resposta', (signal) => estruturado.invoke(mensagensPrompt, { signal }));
    if (!chamada.ok) return this.usarRoteirizado(chamada.modo, chamada.motivo, ...args);

    const { raw, parsed } = chamada.valor;
    const uso = usoDe(raw);
    const custoUsd = this.custo(uso);
    const llm: InfoLlm = {
      modo: 'claude',
      modelo: this.opcoes.modelo,
      tokensEntrada: uso?.input_tokens,
      tokensSaida: uso?.output_tokens,
      tokensCacheLeitura: uso?.input_token_details?.cache_read ?? 0,
      tokensCacheEscrita: uso?.input_token_details?.cache_creation ?? 0,
    };

    const saida = saidaFerramenta.safeParse(parsed);
    if (!saida.success) {
      // Saída cortada pelo max_tokens chega incompleta: o aviso diz a causa, para ajustar LLM_MAX_TOKENS
      const cortada = (raw.response_metadata as { stop_reason?: string } | undefined)?.stop_reason === 'max_tokens';
      this.registro.warn(
        cortada
          ? '[camada 7] Claude atingiu o max_tokens no meio da resposta; tratando como sem certeza (aumente LLM_MAX_TOKENS)'
          : '[camada 7] Claude devolveu uma saída fora do formato; tratando como sem certeza',
      );
      return { texto: '', confianca: 0, itensUsados: [], llm, custoUsd };
    }

    // Condução, fora de escopo e dado pessoal não usam a base: a camada 7 responde com o texto fixo
    if (TEMAS_SEM_LACUNA.has(saida.data.tema)) {
      return { texto: '', confianca: saida.data.confianca, itensUsados: [], tema: saida.data.tema, llm, custoUsd };
    }

    // Toda resposta precisa citar ao menos um trecho enviado nesta chamada, e só trechos enviados
    const enviados = new Map(trechosEnviados(itens, opcoes).map(({ item }) => [item.id, item]));
    const ids = saida.data.itensUsados;
    if (ids.length === 0 || ids.some((id) => !enviados.has(id))) {
      this.registro.warn('[camada 7] Claude devolveu uma resposta sem base; tratando como sem certeza');
      return { texto: '', confianca: 0, itensUsados: [], llm, custoUsd };
    }

    return {
      texto: saida.data.resposta,
      confianca: saida.data.confianca,
      itensUsados: ids.flatMap((id) => enviados.get(id) ?? []),
      tema: saida.data.tema,
      llm,
      custoUsd,
    };
  }
}
