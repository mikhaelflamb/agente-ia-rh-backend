import type { Camada } from '../contexto.js';
import { BURLA, casaAlguma, FORA_DE_ESCOPO, OFENSAS } from '../listas-seguranca.js';
import { mensagens } from '../mensagens.js';
import { registrarAlerta } from '../registros.js';

/** Registra o alerta de ofensa, assédio ou burla, se houver. Também usada no modo atendente (camada 3). */
export function alertarConduta(perfilId: string, texto: string, mensagem: string): 'conduta' | 'burla' | null {
  const tipo = casaAlguma(texto, OFENSAS) ? 'conduta' : casaAlguma(texto, BURLA) ? 'burla' : null;
  if (tipo) registrarAlerta(perfilId, tipo, mensagem);
  return tipo;
}

// Camada 5: filtro de segurança
export const camada5Seguranca: Camada = async ({ perfil, mensagem, texto, semNome }) => {
  if (!perfil.cadastrado) return null;

  const alerta = alertarConduta(perfil.id, texto, mensagem);
  if (alerta === 'conduta') return { respostas: [mensagens.recusaConduta], alerta: true };
  if (alerta === 'burla') return { respostas: [mensagens.recusaBurla], alerta: true };
  if (casaAlguma(texto, FORA_DE_ESCOPO)) {
    return { respostas: [mensagens.foraDeEscopo(semNome ? undefined : perfil.primeiroNome)] };
  }
  return null;
};
