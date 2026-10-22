import type { Camada } from '../contexto.js';
import { BURLA, casaAlguma, FORA_DE_ESCOPO, OFENSAS } from '../listas-seguranca.js';
import { mensagens } from '../mensagens.js';
import { registrarAlerta } from '../registros.js';

// Camada 5: filtro de segurança
export const camada5Seguranca: Camada = async ({ perfil, mensagem, texto, semNome }) => {
  if (!perfil.cadastrado) return null;

  if (casaAlguma(texto, OFENSAS)) {
    registrarAlerta(perfil.id, 'conduta', mensagem);
    return { respostas: [mensagens.recusaConduta] };
  }
  if (casaAlguma(texto, BURLA)) {
    registrarAlerta(perfil.id, 'burla', mensagem);
    return { respostas: [mensagens.recusaBurla] };
  }
  if (casaAlguma(texto, FORA_DE_ESCOPO)) {
    return { respostas: [mensagens.foraDeEscopo(semNome ? undefined : perfil.primeiroNome)] };
  }
  return null;
};
