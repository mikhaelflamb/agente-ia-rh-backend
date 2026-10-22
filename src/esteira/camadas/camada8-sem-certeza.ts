import type { Camada } from '../contexto.js';
import { mensagens } from '../mensagens.js';
import { pareceConteudo } from '../normalizar.js';
import { registrarLacuna } from '../registros.js';

export const SEM_CERTEZA_PARA_TRANSBORDO = 2;

// Camada 8: sem certeza. Registra a lacuna e, na segunda vez seguida, chama o atendente.
// Mensagem curta demais para ser uma pergunta de conteúdo não vira lacuna nem conta para o transbordo.
export const camada8SemCerteza: Camada = async ({ perfil, sessao, mensagem, ranking, semNome }) => {
  if (!perfil.cadastrado) return null;
  const nome = semNome ? undefined : perfil.primeiroNome;
  const confianca = (await ranking())[0]?.similaridade ?? 0;

  if (!pareceConteudo(mensagem)) return { respostas: [mensagens.naoEntendi(nome)], confianca };

  registrarLacuna(perfil.id, mensagem);
  sessao.semCertezaSeguidas += 1;

  if (sessao.semCertezaSeguidas >= SEM_CERTEZA_PARA_TRANSBORDO) {
    sessao.estado = 'com-atendente';
    sessao.semCertezaSeguidas = 0;
    return { respostas: [mensagens.transbordoAutomatico(nome)], transbordo: true, confianca };
  }
  return { respostas: [mensagens.semCerteza(nome)], confianca };
};
