import type { Camada } from '../context.js';
import { registrarTentativaErrada, zerarTentativas } from '../employee-control.js';
import { temSentido } from '../conversation.js';
import { mensagens } from '../messages.js';
import { normalizarTexto } from '../normalize.js';
import { registrarAlerta } from '../records.js';
import type { Sessao } from '../sessions.js';
import { ehMensagemPadrao } from './layer4-commands.js';

// Aceita "12/03/1990, 123", "12/03/1990 123", "12-03-1990 123" e "12031990 123"
const FORMATO_CONFIRMACAO = /(\d{2})[/.-]?(\d{2})[/.-]?(\d{4})\D+(\d{3})/;

// Parece uma tentativa de confirmação: algo como uma data ou uma sequência de 3 dígitos
const PARECE_CONFIRMACAO = /\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}|\d{8}|(^|\D)\d{3}(\D|$)/;

// Apresentação, com ou sem saudação antes: "o meu nome é Bruno", "sou o Bruno Lima", "aqui é a Ana"
const APRESENTACAO =
  /^((oi+|ola|opa|e ai|bom dia|boa tarde|boa noite) )*((o )?meu nome (e|eh)|me chamo|aqui (e|eh)( o| a)?|(eu )?sou( o| a)?|e( o| a)) [a-z]+( [a-z]+){0,2}$/;

/** Só pergunta de conteúdo (mesma regra da lacuna) vira dúvida pendente: saudação, apresentação e "ok" não */
function ehDuvidaPendente(mensagem: string, texto: string): boolean {
  return temSentido(mensagem, texto) && !ehMensagemPadrao(texto) && !APRESENTACAO.test(texto);
}

/** Dúvidas guardadas antes da confirmação; as mais antigas saem */
const MAX_PENDENTES = 3;

/** Guarda a dúvida no fim da fila; repetida, só passa para o fim */
function guardarPendente(sessao: Sessao, mensagem: string, texto: string) {
  const fila = sessao.perguntasPendentes.filter((pergunta) => normalizarTexto(pergunta) !== texto);
  fila.push(mensagem);
  sessao.perguntasPendentes = fila.slice(-MAX_PENDENTES);
}

function lerConfirmacao(mensagem: string) {
  const achado = FORMATO_CONFIRMACAO.exec(mensagem);
  if (!achado) return null;
  const [, dia, mes, ano, digitos] = achado;
  return { nascimento: `${dia}/${mes}/${ano}`, digitosCpf: digitos };
}

// Camada 2: identificação do colaborador
export const camada2Identificacao: Camada = async ({ perfil, sessao, mensagem, texto }) => {
  if (!perfil.cadastrado) {
    sessao.estado = 'bloqueado';
    return { respostas: [mensagens.naoCadastrado] };
  }

  // O perfil bloqueado é tratado antes da esteira (pipeline.ts)
  if (sessao.estado !== 'aguardando-confirmacao') return null;

  // Primeira mensagem: cumprimenta e guarda a dúvida, se houver, para depois da confirmação
  if (!sessao.confirmacaoPedida) {
    sessao.confirmacaoPedida = true;
    if (ehDuvidaPendente(mensagem, texto)) guardarPendente(sessao, mensagem, texto);
    return { respostas: [mensagens.pedirConfirmacao(perfil.primeiroNome)] };
  }

  // Outra coisa no lugar da confirmação (ex.: a dúvida repetida): não conta tentativa
  if (!PARECE_CONFIRMACAO.test(mensagem)) {
    if (ehDuvidaPendente(mensagem, texto)) guardarPendente(sessao, mensagem, texto);
    return { respostas: [mensagens.lembrarConfirmacao] };
  }

  const dados = lerConfirmacao(mensagem);
  const certo =
    dados !== null &&
    dados.nascimento === perfil.confirmacao.nascimento &&
    dados.digitosCpf === perfil.confirmacao.digitosCpf;

  if (certo) {
    sessao.estado = 'identificado';
    zerarTentativas(perfil.id);
    // A mais recente é respondida; as outras só são lembradas no mesmo balão
    const pendentes = sessao.perguntasPendentes;
    sessao.perguntasPendentes = [];
    const pendente = pendentes.at(-1);
    if (pendente) {
      return {
        respostas: [mensagens.confirmadoComDuvida(perfil.primeiroNome)],
        reprocessar: pendente,
        outrasPendentes: pendentes.slice(0, -1),
      };
    }
    return { respostas: [mensagens.confirmado(perfil.primeiroNome)] };
  }

  // As tentativas contam para o perfil: abrir outra sessão não dá novas chances
  const restantes = registrarTentativaErrada(perfil.id);
  if (restantes === 0) {
    sessao.estado = 'bloqueado';
    registrarAlerta(perfil.id, 'identificacao', mensagem);
    return { respostas: [mensagens.bloqueado] };
  }
  return { respostas: [mensagens.confirmacaoErrada(restantes)] };
};
