import type { Camada } from '../contexto.js';
import { registrarTentativaErrada, zerarTentativas } from '../controle-perfil.js';
import { mensagens } from '../mensagens.js';
import { registrarAlerta } from '../registros.js';
import { ehMensagemPadrao } from './camada4-comandos.js';

// Aceita "12/03/1990, 123", "12/03/1990 123", "12-03-1990 123" e "12031990 123"
const FORMATO_CONFIRMACAO = /(\d{2})[/.-]?(\d{2})[/.-]?(\d{4})\D+(\d{3})/;

// Parece uma tentativa de confirmação: algo como uma data ou uma sequência de 3 dígitos
const PARECE_CONFIRMACAO = /\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}|\d{8}|(^|\D)\d{3}(\D|$)/;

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
    if (!ehMensagemPadrao(texto)) sessao.perguntaPendente = mensagem;
    return { respostas: [mensagens.pedirConfirmacao(perfil.primeiroNome)] };
  }

  // Outra coisa no lugar da confirmação (ex.: a dúvida repetida): não conta tentativa
  if (!PARECE_CONFIRMACAO.test(mensagem)) {
    if (!ehMensagemPadrao(texto)) sessao.perguntaPendente = mensagem;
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
    const pendente = sessao.perguntaPendente;
    sessao.perguntaPendente = undefined;
    if (pendente) {
      return { respostas: [mensagens.confirmadoComDuvida(perfil.primeiroNome)], reprocessar: pendente };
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
