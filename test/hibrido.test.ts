import { describe, expect, it } from 'vitest';
import { buscarPerfil, itens } from '../src/data/carregar.js';
import type { ItemBase, Perfil } from '../src/dominio/tipos.js';
import { removerSaudacaoInicial } from '../src/esteira/conversa.js';
import { BuscadorHibrido, RRF_K, type Buscador, type ResultadoBusca } from '../src/rag/buscador.js';

// Buscador híbrido com buscadores falsos (rankings fixos), sem modelo de embeddings

const bruno = buscarPerfil('bruno') as Perfil;
const item = (id: string) => itens.find((i) => i.id === id) as ItemBase;

/** Buscador que devolve um ranking fixo e registra o perfil recebido */
function falso(
  nome: Buscador['nome'],
  ranking: [string, number][],
  limiares = nome === 'tfidf' ? { aprovada: 0.55, gerada: 0.25 } : { aprovada: 0.95, gerada: 0.89 },
) {
  const perfis: Perfil[] = [];
  const buscador: Buscador = {
    nome,
    limiares,
    async buscar(_pergunta, perfil, k): Promise<ResultadoBusca[]> {
      perfis.push(perfil);
      return ranking.slice(0, k).map(([id, score]) => ({ item: item(id), score }));
    },
  };
  return { buscador, perfis };
}

describe('BuscadorHibrido', () => {
  it('combina os rankings por Reciprocal Rank Fusion (k=60), com score normalizado', async () => {
    const tfidf = falso('tfidf', [['va-valor', 0.6], ['va-operadora', 0.4], ['va-ferias', 0.1]]);
    const emb = falso('embeddings', [['va-operadora', 0.92], ['va-valor', 0.91], ['va-ferias', 0.85]]);
    const resultados = await new BuscadorHibrido(tfidf.buscador, emb.buscador).buscar('x', bruno, 10);

    // va-valor e va-operadora empatam (1º num, 2º no outro); va-ferias é 3º nos dois
    const esperado = (1 / (RRF_K + 1) + 1 / (RRF_K + 2)) / (2 / (RRF_K + 1));
    expect(resultados.map((r) => r.item.id).sort()).toEqual(['va-ferias', 'va-operadora', 'va-valor']);
    expect(resultados[0].score).toBeCloseTo(esperado, 10);
    expect(resultados.at(-1)?.item.id).toBe('va-ferias');
    // Os dois buscadores recebem o perfil: o filtro vem antes da busca, em cada um
    expect(tfidf.perfis).toEqual([bruno]);
    expect(emb.perfis).toEqual([bruno]);
  });

  it('camada 6 só quando o TF-IDF passa do limiar e o 1º dele é também o 1º dos embeddings', async () => {
    const tfidf = falso('tfidf', [['va-valor', 0.8], ['va-operadora', 0.3]]);
    const concordam = falso('embeddings', [['va-valor', 0.95], ['va-ferias', 0.9], ['va-operadora', 0.9]]);
    // Antes bastava estar entre os 3 primeiros; com o item em 2º lugar, não há resposta pronta
    const discordam = falso('embeddings', [['va-operadora', 0.95], ['va-valor', 0.9], ['va-ferias', 0.9]]);

    const sim = await new BuscadorHibrido(tfidf.buscador, concordam.buscador).buscar('x', bruno, 5);
    expect(sim[0]).toMatchObject({ item: { id: 'va-valor' }, aprovado: true });
    expect(sim.slice(1).every((r) => r.aprovado === false)).toBe(true);

    const nao = await new BuscadorHibrido(tfidf.buscador, discordam.buscador).buscar('x', bruno, 5);
    expect(nao.every((r) => r.aprovado === false)).toBe(true);

    const tfidfBaixo = falso('tfidf', [['va-valor', 0.5]]);
    const baixo = await new BuscadorHibrido(tfidfBaixo.buscador, concordam.buscador).buscar('x', bruno, 5);
    expect(baixo.every((r) => r.aprovado === false)).toBe(true);
  });

  it('camada 7 recebe só os 3 primeiros da fusão', async () => {
    const tfidf = falso('tfidf', [['va-valor', 0.4], ['va-operadora', 0.3], ['va-ferias', 0.2], ['va-modalidade', 0.1]]);
    const emb = falso('embeddings', [['va-valor', 0.9], ['va-operadora', 0.88], ['va-ferias', 0.87], ['va-modalidade', 0.86]]);
    const resultados = await new BuscadorHibrido(tfidf.buscador, emb.buscador).buscar('x', bruno, 10);
    expect(resultados.map((r) => r.relevante)).toEqual([true, true, true, false]);
  });

  it.each([
    ['os dois abaixo: camada 8 sem Claude', 0.2, 0.88, false],
    ['só o TF-IDF acima', 0.3, 0.88, true],
    ['só os embeddings acima', 0.2, 0.9, true],
  ])('%s', async (_caso, scoreTfidf, scoreEmb, relevante) => {
    const tfidf = falso('tfidf', [['va-valor', scoreTfidf]]);
    const emb = falso('embeddings', [['va-valor', scoreEmb]]);
    const [primeiro] = await new BuscadorHibrido(tfidf.buscador, emb.buscador).buscar('x', bruno, 3);
    expect(primeiro.relevante).toBe(relevante);
  });

  it('perfil sem itens não devolve nada', async () => {
    const vazio = falso('tfidf', []);
    expect(await new BuscadorHibrido(vazio.buscador, falso('embeddings', []).buscador).buscar('x', bruno, 3)).toEqual([]);
  });
});

describe('removerSaudacaoInicial', () => {
  it.each([
    ['Oi, Bruno! No mês da admissão o valor é proporcional.', 'No mês da admissão o valor é proporcional.'],
    ['Olá Bruno, o valor é R$ 1.222,00.', 'O valor é R$ 1.222,00.'],
    ['Oi! o cartão fica no DP.', 'O cartão fica no DP.'],
    ['Bom dia, Bruno. A segunda via é pelo app.', 'A segunda via é pelo app.'],
    ['Bruno, no mês da admissão o valor é proporcional.', 'Bruno, no mês da admissão o valor é proporcional.'],
    ['Oito dias depois o cartão fica pronto.', 'Oito dias depois o cartão fica pronto.'],
    ['Olá', 'Olá'],
  ])('"%s" → "%s"', (entrada, saida) => {
    expect(removerSaudacaoInicial(entrada, 'Bruno')).toBe(saida);
  });
});
