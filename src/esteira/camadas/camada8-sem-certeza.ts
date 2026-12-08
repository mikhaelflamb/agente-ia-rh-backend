import type { Camada } from '../contexto.js';
import { temSentido } from '../conversa.js';
import { mensagens } from '../mensagens.js';
import { registrarLacuna } from '../registros.js';
import { mascararDadosPessoais } from '../../seguranca/mascarar.js';

export const SEM_CERTEZA_PARA_TRANSBORDO = 2;

// Camada 8: sem certeza. Registra a lacuna e, na segunda vez seguida, chama o atendente.
// Mensagem sem sentido identificável ("hmm", letras soltas) recebe "não entendi": não vira lacuna nem conta para o transbordo.
// Pergunta clara, ou que cita um assunto de Pessoas sem conteúdo na base (bônus, feriado...), recebe "sem informação" e vira lacuna.
export const camada8SemCerteza: Camada = async ({ perfil, sessao, mensagem, texto, ranking, semNome }) => {
  if (!perfil.cadastrado) return null;
  const nome = semNome ? undefined : perfil.primeiroNome;
  const confianca = (await ranking())[0]?.similaridade ?? 0;

  if (!temSentido(mensagem, texto)) return { respostas: [mensagens.naoEntendi(nome)], confianca };

  // GET /api/lacunas nunca mostra CPF, telefone ou data
  registrarLacuna(perfil.id, mascararDadosPessoais(mensagem));
  sessao.semCertezaSeguidas += 1;

  if (sessao.semCertezaSeguidas >= SEM_CERTEZA_PARA_TRANSBORDO) {
    sessao.estado = 'com-atendente';
    sessao.semCertezaSeguidas = 0;
    return { respostas: [mensagens.transbordoAutomatico(nome)], transbordo: true, confianca };
  }
  return { respostas: [mensagens.semInformacao(nome)], confianca };
};
