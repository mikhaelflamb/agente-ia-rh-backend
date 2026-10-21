import type { ItemBase, PerfilCadastrado } from '../dominio/tipos.js';
import type { ItemRelevante } from './busca.js';
import { mensagens } from './mensagens.js';
import type { Troca } from './sessoes.js';

export interface RespostaGerada {
  texto: string;
  /** 0 a 1 */
  confianca: number;
  itensUsados: ItemBase[];
}

// Camada 7 depende só desta interface: na Fase 4 o GeradorRoteirizado é trocado pelo Claude
export interface GeradorResposta {
  gerar(
    pergunta: string,
    perfil: PerfilCadastrado,
    itens: ItemRelevante[],
    historico: Troca[],
  ): Promise<RespostaGerada>;
}

const ITENS_POR_RESPOSTA = 2;

/** Sem IA: junta as respostas aprovadas dos itens mais próximos, com uma frase de abertura */
export class GeradorRoteirizado implements GeradorResposta {
  async gerar(_pergunta: string, perfil: PerfilCadastrado, itens: ItemRelevante[]): Promise<RespostaGerada> {
    const escolhidos = itens.slice(0, ITENS_POR_RESPOSTA);
    const corpo = escolhidos.map(({ item }) => item.respostaAprovada).join('\n\n');
    return {
      texto: `${mensagens.aberturaGerada(perfil.primeiroNome)}\n\n${corpo}`,
      confianca: escolhidos[0]?.similaridade ?? 0,
      itensUsados: escolhidos.map(({ item }) => item),
    };
  }
}
