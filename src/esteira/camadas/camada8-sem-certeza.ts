import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';
import { registrarLacuna } from '../registros.js';

export const SEM_CERTEZA_PARA_TRANSBORDO = 2;

// Camada 8: sem certeza. Registra a lacuna e, na segunda vez seguida, chama o atendente.
export const camada8SemCerteza: Camada = async ({ perfil, sessao, mensagem, ranking }) => {
  if (!perfil.cadastrado) return null;
  const nome = perfil.primeiroNome;
  const confianca = ranking()[0]?.similaridade ?? 0;

  registrarLacuna(perfil.id, mensagem);
  sessao.semCertezaSeguidas += 1;

  if (sessao.semCertezaSeguidas >= SEM_CERTEZA_PARA_TRANSBORDO) {
    sessao.estado = 'com-atendente';
    sessao.semCertezaSeguidas = 0;
    return { respostas: [mensagens.transbordoAutomatico(nome)], transbordo: true, confianca };
  }
  return { respostas: [mensagens.semCerteza(nome)], confianca };
};
