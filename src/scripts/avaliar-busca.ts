// Avaliação da busca: npm run avaliar:busca [-- --salvar docs/avaliacao/busca-tfidf.md]
// Roda o buscador de RETRIEVER (tfidf ou embeddings, com o filtro de perfil) sobre test/avaliacao/perguntas.json e
// mede hit@1, hit@3 e, nas perguntas sem resposta na base, se a melhor similaridade ficou abaixo do limiar de geração.
// Com RETRIEVER=embeddings, roda também o TF-IDF e compara os dois lado a lado. Sem rede (fora o download do modelo) e sem Claude.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buscarPerfil, itens } from '../data/carregar.js';
import { env } from '../env.js';
import { criarBuscador, type Buscador, type ResultadoBusca } from '../rag/buscador.js';

interface Pergunta {
  id: string;
  categoria: string;
  perfilId: string;
  pergunta: string;
  /** Pergunta anterior do colaborador, nas continuações */
  anterior?: string;
  /** Id do item esperado, ou null quando o certo é "sem certeza" */
  esperado: string | null;
}

interface Resultado {
  pergunta: Pergunta;
  top: ResultadoBusca[];
  usouAnterior: boolean;
  hit1: boolean;
  hit3: boolean;
  /** A melhor similaridade ficou abaixo do limiar de geração (a esteira manda para a camada 8) */
  abaixoDoLimiar: boolean;
  acertou: boolean;
}

interface Avaliacao {
  buscador: Buscador;
  resultados: Resultado[];
  comResposta: Resultado[];
  semResposta: Resultado[];
  hit1: number;
  hit3: number;
  utilizaveis: number;
  abaixo: number;
}

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const perguntas = JSON.parse(readFileSync(resolve(raiz, 'test/avaliacao/perguntas.json'), 'utf8')) as Pergunta[];

/** Mesma regra do pipeline: com similaridade baixa, tenta de novo juntando a pergunta anterior */
async function buscar(buscador: Buscador, { pergunta, anterior, perfilId }: Pergunta) {
  const perfil = buscarPerfil(perfilId);
  if (!perfil) throw new Error(`Perfil "${perfilId}" não existe`);
  const direto = await buscador.buscar(pergunta, perfil, 3);
  const { gerada } = buscador.limiares;
  if ((direto[0]?.score ?? 0) >= gerada || !anterior) return { top: direto, usouAnterior: false };
  const juntando = await buscador.buscar(`${anterior} ${pergunta}`, perfil, 3);
  if ((juntando[0]?.score ?? 0) < gerada) return { top: direto, usouAnterior: false };
  return { top: juntando, usouAnterior: true };
}

async function avaliar(buscador: Buscador): Promise<Avaliacao> {
  const resultados: Resultado[] = [];
  for (const pergunta of perguntas) {
    if (pergunta.esperado && !itens.some((item) => item.id === pergunta.esperado)) {
      throw new Error(`${pergunta.id}: item "${pergunta.esperado}" não existe no base.json`);
    }
    const { top, usouAnterior } = await buscar(buscador, pergunta);
    const ids = top.map(({ item }) => item.id);
    const hit1 = pergunta.esperado !== null && ids[0] === pergunta.esperado;
    const hit3 = pergunta.esperado !== null && ids.includes(pergunta.esperado);
    const abaixoDoLimiar = (top[0]?.score ?? 0) < buscador.limiares.gerada;
    resultados.push({
      pergunta,
      top,
      usouAnterior,
      hit1,
      hit3,
      abaixoDoLimiar,
      acertou: pergunta.esperado === null ? abaixoDoLimiar : hit1,
    });
  }
  const comResposta = resultados.filter((r) => r.pergunta.esperado !== null);
  const semResposta = resultados.filter((r) => r.pergunta.esperado === null);
  return {
    buscador,
    resultados,
    comResposta,
    semResposta,
    hit1: comResposta.filter((r) => r.hit1).length,
    hit3: comResposta.filter((r) => r.hit3).length,
    // Com resposta na base, a busca também precisa passar do limiar para a esteira usar o item
    utilizaveis: comResposta.filter((r) => r.hit1 && !r.abaixoDoLimiar).length,
    abaixo: semResposta.filter((r) => r.abaixoDoLimiar).length,
  };
}

const pct = (parte: number, total: number) => (total === 0 ? '-' : `${((parte / total) * 100).toFixed(1)}%`);
const fmt = (n: number) => n.toFixed(2);
const fracao = (parte: number, total: number) => `${parte}/${total} (${pct(parte, total)})`;
const celula = (texto: string) => texto.replace(/\|/g, '\\|');

function metricas(a: Avaliacao): [string, string][] {
  return [
    ['hit@1 (com resposta)', fracao(a.hit1, a.comResposta.length)],
    ['hit@3 (com resposta)', fracao(a.hit3, a.comResposta.length)],
    ['hit@1 e acima do limiar de geração (item chega à esteira)', fracao(a.utilizaveis, a.comResposta.length)],
    ['Sem resposta abaixo do limiar de geração', fracao(a.abaixo, a.semResposta.length)],
  ];
}

const categorias = [...new Set(perguntas.map((p) => p.categoria))];

function taxaCategoria(a: Avaliacao, categoria: string) {
  const grupo = a.resultados.filter((r) => r.pergunta.categoria === categoria);
  return { total: grupo.length, acertos: grupo.filter((r) => r.acertou).length };
}

/** Faixa de similaridade do 1º lugar: ajuda a escolher os limiares pelo conjunto, não por pergunta */
function distribuicao(a: Avaliacao): string[] {
  const faixa = (valores: number[]) => {
    if (valores.length === 0) return '-';
    const ordenados = [...valores].sort((x, y) => x - y);
    const mediana = ordenados[Math.floor(ordenados.length / 2)];
    return `${fmt(ordenados[0])} / ${fmt(mediana)} / ${fmt(ordenados.at(-1)!)}`;
  };
  const melhor = (r: Resultado) => r.top[0]?.score ?? 0;
  return [
    '| Grupo | Perguntas | 1º lugar: mínimo / mediana / máximo |',
    '| --- | --- | --- |',
    `| Com resposta, acerto no 1º lugar | ${a.comResposta.filter((r) => r.hit1).length} | ${faixa(a.comResposta.filter((r) => r.hit1).map(melhor))} |`,
    `| Com resposta, erro no 1º lugar | ${a.comResposta.filter((r) => !r.hit1).length} | ${faixa(a.comResposta.filter((r) => !r.hit1).map(melhor))} |`,
    `| Sem resposta na base | ${a.semResposta.length} | ${faixa(a.semResposta.map(melhor))} |`,
  ];
}

function detalhes(a: Avaliacao): string[] {
  const linhas: string[] = [];
  const { aprovada, gerada } = a.buscador.limiares;
  linhas.push(`Limiares: aprovada ${aprovada}, geração ${gerada}.`, '');
  linhas.push('| Métrica | Resultado |', '| --- | --- |', ...metricas(a).map(([m, v]) => `| ${m} | ${v} |`), '');

  linhas.push('### Por categoria', '', '| Categoria | Perguntas | Acertos | Taxa |', '| --- | --- | --- | --- |');
  for (const categoria of categorias) {
    const { total, acertos } = taxaCategoria(a, categoria);
    linhas.push(`| ${categoria} | ${total} | ${acertos} | ${pct(acertos, total)} |`);
  }
  linhas.push('', 'Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do limiar de geração nas sem resposta.', '');

  linhas.push('### Similaridade do 1º lugar', '', ...distribuicao(a), '');

  const erros = a.resultados.filter((r) => !r.acertou);
  linhas.push(`### Perguntas que erraram (${erros.length})`, '');
  linhas.push('| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |');
  linhas.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of erros) {
    const [primeiro, ...resto] = r.top;
    const pergunta = r.pergunta.anterior ? `${r.pergunta.pergunta} (anterior: ${r.pergunta.anterior})` : r.pergunta.pergunta;
    const colunas = [
      r.pergunta.id,
      r.pergunta.categoria,
      r.pergunta.perfilId,
      celula(pergunta),
      r.pergunta.esperado ?? 'sem certeza',
      primeiro ? `${primeiro.item.id} (${fmt(primeiro.score)})` : '-',
      resto.map(({ item, score }) => `${item.id} (${fmt(score)})`).join(', ') || '-',
      r.pergunta.esperado === null ? 'n/a' : r.hit3 ? 'sim' : 'não',
    ];
    linhas.push(`| ${colunas.join(' | ')} |`);
  }
  linhas.push('');

  linhas.push('### Todas as perguntas', '', '| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |', '| --- | --- | --- | --- | --- | --- |');
  for (const r of a.resultados) {
    const primeiro = r.top[0];
    linhas.push(
      `| ${r.pergunta.id} | ${r.pergunta.esperado ?? 'sem certeza'} | ${primeiro?.item.id ?? '-'} | ${fmt(primeiro?.score ?? 0)} | ${r.usouAnterior ? 'sim' : 'não'} | ${r.acertou ? 'acertou' : 'errou'} |`,
    );
  }
  return linhas;
}

function comparacao(base: Avaliacao, nova: Avaliacao): string[] {
  const linhas = ['## Comparação lado a lado', '', `| Métrica | ${base.buscador.nome} | ${nova.buscador.nome} |`, '| --- | --- | --- |'];
  const [mb, mn] = [metricas(base), metricas(nova)];
  mb.forEach(([nome, valor], i) => linhas.push(`| ${nome} | ${valor} | ${mn[i][1]} |`));
  linhas.push('', `| Categoria | ${base.buscador.nome} | ${nova.buscador.nome} |`, '| --- | --- | --- |');
  for (const categoria of categorias) {
    const [b, n] = [taxaCategoria(base, categoria), taxaCategoria(nova, categoria)];
    linhas.push(`| ${categoria} | ${b.acertos}/${b.total} | ${n.acertos}/${n.total} |`);
  }
  linhas.push('', '| ID | Esperado | 1º lugar ' + base.buscador.nome + ' | 1º lugar ' + nova.buscador.nome + ' | Mudou |', '| --- | --- | --- | --- | --- |');
  base.resultados.forEach((rb, i) => {
    const rn = nova.resultados[i];
    if (rb.acertou === rn.acertou) return;
    const primeiro = (r: Resultado) => (r.top[0] ? `${r.top[0].item.id} (${fmt(r.top[0].score)})` : '-');
    linhas.push(
      `| ${rb.pergunta.id} | ${rb.pergunta.esperado ?? 'sem certeza'} | ${primeiro(rb)} | ${primeiro(rn)} | ${rn.acertou ? 'passou a acertar' : 'passou a errar'} |`,
    );
  });
  linhas.push('');
  return linhas;
}

const principal = await criarBuscador(env.RETRIEVER);
const avaliacaoPrincipal = await avaliar(principal);
const linhas: string[] = [];
linhas.push(`Perguntas: ${perguntas.length} (${avaliacaoPrincipal.comResposta.length} com resposta na base, ${avaliacaoPrincipal.semResposta.length} sem resposta).`, '');

if (principal.nome !== 'tfidf') {
  const tfidf = await avaliar(await criarBuscador('tfidf'));
  linhas.push(...comparacao(tfidf, avaliacaoPrincipal));
}
linhas.push(`## Detalhes: ${principal.nome}`, '', ...detalhes(avaliacaoPrincipal));

const relatorio = linhas.join('\n');
console.log(relatorio);

const indiceSalvar = process.argv.indexOf('--salvar');
if (indiceSalvar !== -1) {
  const destino = resolve(raiz, process.argv[indiceSalvar + 1] ?? `docs/avaliacao/busca-${principal.nome}.md`);
  const descricao =
    principal.nome === 'tfidf'
      ? 'A busca é a TF-IDF com cosseno (`src/esteira/busca.ts`)'
      : `A busca é por embeddings (\`${env.EMBEDDINGS_MODELO}\`, LangChain \`MemoryVectorStore\`), comparada com a TF-IDF`;
  const cabecalho = [
    `# Avaliação da busca · ${principal.nome === 'tfidf' ? 'linha de base (TF-IDF)' : 'embeddings'}`,
    '',
    `Gerado por \`npm run avaliar:busca\` (RETRIEVER=${principal.nome}) em ${new Date().toISOString().slice(0, 10)}, sobre \`test/avaliacao/perguntas.json\`.`,
    `${descricao}, com o filtro de perfil e a nova tentativa juntando a pergunta anterior, como no pipeline. Sem Claude.`,
    '',
  ].join('\n');
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, `${cabecalho}\n${relatorio}\n`, 'utf8');
  console.log(`\nRelatório salvo em ${destino}`);
}
