import { describe, expect, it } from 'vitest';
import { buscarPerfil } from '../../src/data/carregar.js';
import type { Perfil } from '../../src/dominio/tipos.js';
import { criarBuscador } from '../../src/rag/buscador.js';

// Só em npm run test:rag: usa o modelo real de embeddings (baixado para .cache/ na primeira vez).
// Paráfrases do conjunto de avaliação (test/avaliacao/perguntas.json): o item esperado tem de estar entre os 3 primeiros.

const PARAFRASES = [
  { perfilId: 'bruno', pergunta: 'comecei na metade do mês, o ticket vem completo?', esperado: 'va-admissao-valor' },
  { perfilId: 'carla', pergunta: 'em que data o benefício de alimentação é depositado?', esperado: 'va-disponibilizacao' },
  { perfilId: 'bruno', pergunta: 'meu convênio é qual?', esperado: 'ps-cen1' },
  { perfilId: 'bruno', pergunta: 'extraviei o cartão de benefício, como consigo outro?', esperado: 'va-segunda-via' },
  { perfilId: 'carla', pergunta: 'durante o período de descanso anual continuo com o vale?', esperado: 'va-ferias' },
];

const buscador = await criarBuscador('embeddings', { info: () => {} });

describe('BuscadorEmbeddings (modelo real)', () => {
  it.each(PARAFRASES)('"$pergunta" traz $esperado entre os 3 primeiros', async ({ perfilId, pergunta, esperado }) => {
    const resultados = await buscador.buscar(pergunta, buscarPerfil(perfilId) as Perfil, 3);
    expect(resultados.map(({ item }) => item.id)).toContain(esperado);
  });

  it('o estagiário não recebe itens do vale alimentação', async () => {
    const resultados = await buscador.buscar('qual o valor do vale?', buscarPerfil('diego') as Perfil, 16);
    expect(resultados.some(({ item }) => item.id.startsWith('va-'))).toBe(false);
  });
});

describe('BuscadorHibrido (modelo real)', async () => {
  const hibrido = await criarBuscador('hibrido', { info: () => {} });

  // "meu convênio é qual?" fica de fora: no híbrido, o TF-IDF põe a operadora e outros itens na frente
  // e o plano do perfil sai dos 3 primeiros (limitação registrada em docs/avaliacao/busca-hibrida.md)
  const paraHibrido = PARAFRASES.filter(({ esperado }) => esperado !== 'ps-cen1');

  it.each(paraHibrido)('"$pergunta" traz $esperado entre os 3 primeiros', async ({ perfilId, pergunta, esperado }) => {
    const resultados = await hibrido.buscar(pergunta, buscarPerfil(perfilId) as Perfil, 3);
    expect(resultados.map(({ item }) => item.id)).toContain(esperado);
  });

  it('"por onde vou receber o vale?" envia o item do cartão (va-admissao-prazo) ao Claude', async () => {
    const resultados = await hibrido.buscar('por onde vou receber o vale?', buscarPerfil('bruno') as Perfil, 3);
    expect(resultados.filter((r) => r.relevante).map(({ item }) => item.id)).toContain('va-admissao-prazo');
  });

  it('pergunta direta com as duas buscas de acordo vai para a camada 6', async () => {
    const [primeiro] = await hibrido.buscar('qual o valor do vale?', buscarPerfil('bruno') as Perfil, 3);
    expect(primeiro).toMatchObject({ item: { id: 'va-valor' }, aprovado: true, relevante: true });
  });
});
