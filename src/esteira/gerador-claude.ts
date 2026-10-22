import type Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import type { PerfilCadastrado } from '../dominio/tipos.js';
import type { ItemRelevante } from './busca.js';
import { TEMAS_SEM_LACUNA } from './conversa.js';
import {
  GeradorRoteirizado,
  type GeradorResposta,
  type InfoLlm,
  type ModoLlm,
  type OpcoesGeracao,
  type RespostaGerada,
} from './gerador.js';
import type { OrcamentoDiario } from './orcamento.js';
import { PROMPT_SISTEMA } from './prompt-sistema.js';
import type { Troca } from './sessoes.js';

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

export interface OpcoesClaude {
  /** Só o necessário do cliente da Anthropic (facilita o mock nos testes) */
  cliente: Pick<Anthropic, 'messages'>;
  modelo: string;
  maxTokens: number;
  timeoutMs: number;
  limitePorMinuto: number;
  precos: PrecosLlm;
  orcamento: OrcamentoDiario;
  registro?: Registro;
}

const MAX_ITENS = 4;
const MAX_TROCAS = 4;
const JANELA_MS = 60 * 1000;

const FERRAMENTA: Anthropic.Tool = {
  name: 'responder',
  description: 'Envia a resposta final ao colaborador, com a confiança e os ids dos trechos usados.',
  input_schema: {
    type: 'object',
    properties: {
      resposta: { type: 'string', description: 'Mensagem de WhatsApp para o colaborador' },
      tema: { type: 'string', description: 'Tema da base ao qual a pergunta pertence' },
      confianca: { type: 'number', minimum: 0, maximum: 1 },
      itensUsados: { type: 'array', items: { type: 'string' } },
    },
    required: ['resposta', 'tema', 'confianca', 'itensUsados'],
  },
};

const saidaFerramenta = z.object({
  resposta: z.string().min(1),
  tema: z.string(),
  confianca: z.number().min(0).max(1),
  itensUsados: z.array(z.string()),
});

/** Custo em US$ a partir do usage da resposta */
export function calcularCustoUsd(uso: Anthropic.Usage, precos: PrecosLlm): number {
  const tokens =
    uso.input_tokens * precos.entrada +
    uso.output_tokens * precos.saida +
    (uso.cache_read_input_tokens ?? 0) * precos.cacheLeitura +
    (uso.cache_creation_input_tokens ?? 0) * precos.cacheEscrita;
  return tokens / 1_000_000;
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

  const trechos = itens
    .slice(0, MAX_ITENS)
    .map(
      ({ item }) =>
        `[${item.id}] Tema: ${item.tema}\nPergunta: ${item.perguntaPrincipal}\nResposta aprovada: ${item.respostaAprovada}`,
    )
    .join('\n\n');

  const conversa = historico
    .slice(-MAX_TROCAS)
    .map((troca) => `Colaborador: ${troca.pergunta}\nAssistente: ${troca.respostas.join(' ')}`)
    .join('\n');

  return [
    `<perfil>\n${perfilResumido}\n</perfil>`,
    `<trechos>\n${trechos || '(nenhum trecho encontrado)'}\n</trechos>`,
    `<conversa>\n${conversa || '(início da conversa)'}\n</conversa>`,
    `<pergunta>\n${pergunta}\n</pergunta>`,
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

export class GeradorClaude implements GeradorResposta {
  readonly modo = 'claude';
  private readonly roteirizado: GeradorResposta = new GeradorRoteirizado();
  private readonly chamadasRecentes: number[] = [];
  private readonly registro: Registro;

  constructor(private readonly opcoes: OpcoesClaude) {
    this.registro = opcoes.registro ?? { warn: (mensagem) => console.warn(mensagem) };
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

  async gerar(
    pergunta: string,
    perfil: PerfilCadastrado,
    itens: ItemRelevante[],
    historico: Troca[],
    opcoes: OpcoesGeracao = {},
  ): Promise<RespostaGerada> {
    const args = [pergunta, perfil, itens, historico, opcoes] as const;
    const { cliente, modelo, maxTokens, timeoutMs, precos, orcamento } = this.opcoes;

    if (orcamento.esgotado()) {
      return this.usarRoteirizado('orcamento-esgotado', 'Orçamento diário do Claude esgotado', ...args);
    }
    if (!this.dentroDoLimite()) {
      return this.usarRoteirizado('fallback', 'Limite de chamadas por minuto ao Claude atingido', ...args);
    }

    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(), timeoutMs);
    let resposta: Anthropic.Message;
    try {
      resposta = await cliente.messages.create(
        {
          model: modelo,
          max_tokens: maxTokens,
          system: [{ type: 'text', text: PROMPT_SISTEMA, cache_control: { type: 'ephemeral' } }],
          tools: [FERRAMENTA],
          tool_choice: { type: 'tool', name: FERRAMENTA.name },
          // Uso forçado de ferramenta exige o thinking desligado
          thinking: { type: 'disabled' },
          messages: [{ role: 'user', content: montarMensagem(pergunta, perfil, itens, historico, opcoes) }],
        },
        { signal: controle.signal, maxRetries: 0 },
      );
    } catch (erro) {
      const motivo = controle.signal.aborted
        ? `Claude não respondeu em ${timeoutMs} ms`
        : `Falha na chamada ao Claude: ${descreverErro(erro)}`;
      return this.usarRoteirizado('fallback', motivo, ...args);
    } finally {
      clearTimeout(relogio);
    }

    const uso = resposta.usage;
    const custoUsd = calcularCustoUsd(uso, precos);
    orcamento.somar(custoUsd);
    const llm: InfoLlm = {
      modo: 'claude',
      modelo: resposta.model,
      tokensEntrada: uso.input_tokens,
      tokensSaida: uso.output_tokens,
      tokensCacheLeitura: uso.cache_read_input_tokens ?? 0,
      tokensCacheEscrita: uso.cache_creation_input_tokens ?? 0,
    };

    const bloco = resposta.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
    const saida = saidaFerramenta.safeParse(bloco?.input);
    if (!saida.success) {
      this.registro.warn('[camada 7] Claude devolveu uma saída fora do formato; tratando como sem certeza');
      return { texto: '', confianca: 0, itensUsados: [], llm, custoUsd };
    }

    // Condução, fora de escopo e dado pessoal não usam a base: a camada 7 responde com o texto fixo
    if (TEMAS_SEM_LACUNA.has(saida.data.tema)) {
      return { texto: '', confianca: saida.data.confianca, itensUsados: [], tema: saida.data.tema, llm, custoUsd };
    }

    // Toda resposta precisa citar ao menos um trecho enviado nesta chamada, e só trechos enviados
    const enviados = new Map(itens.slice(0, MAX_ITENS).map(({ item }) => [item.id, item]));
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
