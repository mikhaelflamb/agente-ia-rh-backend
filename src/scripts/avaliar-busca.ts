// Avaliação da busca: npm run avaliar:busca [-- --salvar docs/avaliacao/busca-tfidf.md]
// Roda a busca atual (TF-IDF com o filtro de perfil) sobre test/avaliacao/perguntas.json e mede hit@1, hit@3
// e, nas perguntas sem resposta na base, se a melhor similaridade ficou abaixo do LIMIAR_GERADA. Sem rede e sem Claude.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buscarPerfil, itens } from '../data/carregar.js';
import { itensParaPerfil } from '../dominio/filtro.js';
import { env } from '../env.js';
import { ranquear, type ItemRelevante } from '../esteira/busca.js';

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
  top: ItemRelevante[];
  usouAnterior: boolean;
  hit1: boolean;
  hit3: boolean;
  /** Só nas perguntas sem resposta: a melhor similaridade ficou abaixo do LIMIAR_GERADA */
  abaixoDoLimiar: boolean;
  acertou: boolean;
}

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const perguntas = JSON.parse(readFileSync(resolve(raiz, 'test/avaliacao/perguntas.json'), 'utf8')) as Pergunta[];

/** Mesma regra do pipeline: com similaridade baixa, tenta de novo juntando a pergunta anterior */
function buscar({ pergunta, anterior }: Pergunta, itensPerfil: typeof itens) {
  const direto = ranquear(pergunta, itensPerfil);
  if ((direto[0]?.similaridade ?? 0) >= env.LIMIAR_GERADA || !anterior) return { ranking: direto, usouAnterior: false };
  const juntando = ranquear(`${anterior} ${pergunta}`, itensPerfil);
  if ((juntando[0]?.similaridade ?? 0) < env.LIMIAR_GERADA) return { ranking: direto, usouAnterior: false };
  return { ranking: juntando, usouAnterior: true };
}

function avaliar(pergunta: Pergunta): Resultado {
  const perfil = buscarPerfil(pergunta.perfilId);
  if (!perfil) throw new Error(`${pergunta.id}: perfil "${pergunta.perfilId}" não existe`);
  if (pergunta.esperado && !itens.some((item) => item.id === pergunta.esperado)) {
    throw new Error(`${pergunta.id}: item "${pergunta.esperado}" não existe no base.json`);
  }
  const { ranking, usouAnterior } = buscar(pergunta, itensParaPerfil(perfil, itens));
  const top = ranking.slice(0, 3);
  const ids = top.map(({ item }) => item.id);
  const melhor = top[0]?.similaridade ?? 0;
  const hit1 = pergunta.esperado !== null && ids[0] === pergunta.esperado;
  const hit3 = pergunta.esperado !== null && ids.includes(pergunta.esperado);
  const abaixoDoLimiar = melhor < env.LIMIAR_GERADA;
  return { pergunta, top, usouAnterior, hit1, hit3, abaixoDoLimiar, acertou: pergunta.esperado === null ? abaixoDoLimiar : hit1 };
}

const pct = (parte: number, total: number) => (total === 0 ? '-' : `${((parte / total) * 100).toFixed(1)}%`);
const fmt = (n: number) => n.toFixed(2);
const celula = (texto: string) => texto.replace(/\|/g, '\\|');

const resultados = perguntas.map(avaliar);
const comResposta = resultados.filter((r) => r.pergunta.esperado !== null);
const semResposta = resultados.filter((r) => r.pergunta.esperado === null);
const hit1 = comResposta.filter((r) => r.hit1).length;
const hit3 = comResposta.filter((r) => r.hit3).length;
const abaixo = semResposta.filter((r) => r.abaixoDoLimiar).length;
// Com resposta na base, a busca também precisa passar do LIMIAR_GERADA para a esteira usar o item
const utilizaveis = comResposta.filter((r) => r.hit1 && !r.abaixoDoLimiar).length;

const linhas: string[] = [];
linhas.push('## Resumo', '');
linhas.push(`Perguntas: ${resultados.length} (${comResposta.length} com resposta na base, ${semResposta.length} sem resposta).`);
linhas.push(`Limiares: LIMIAR_APROVADA ${env.LIMIAR_APROVADA}, LIMIAR_GERADA ${env.LIMIAR_GERADA}.`, '');
linhas.push('| Métrica | Resultado |', '| --- | --- |');
linhas.push(`| hit@1 (com resposta) | ${hit1}/${comResposta.length} (${pct(hit1, comResposta.length)}) |`);
linhas.push(`| hit@3 (com resposta) | ${hit3}/${comResposta.length} (${pct(hit3, comResposta.length)}) |`);
linhas.push(`| hit@1 e acima do LIMIAR_GERADA (item chega à esteira) | ${utilizaveis}/${comResposta.length} (${pct(utilizaveis, comResposta.length)}) |`);
linhas.push(`| Sem resposta abaixo do LIMIAR_GERADA | ${abaixo}/${semResposta.length} (${pct(abaixo, semResposta.length)}) |`);
linhas.push('');

linhas.push('### Por categoria', '', '| Categoria | Perguntas | Acertos | Taxa |', '| --- | --- | --- | --- |');
for (const categoria of [...new Set(resultados.map((r) => r.pergunta.categoria))]) {
  const grupo = resultados.filter((r) => r.pergunta.categoria === categoria);
  const acertos = grupo.filter((r) => r.acertou).length;
  linhas.push(`| ${categoria} | ${grupo.length} | ${acertos} | ${pct(acertos, grupo.length)} |`);
}
linhas.push('', 'Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do LIMIAR_GERADA nas sem resposta.', '');

const erros = resultados.filter((r) => !r.acertou);
linhas.push(`## Perguntas que erraram (${erros.length})`, '');
linhas.push('| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |');
linhas.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
for (const r of erros) {
  const [primeiro, ...resto] = r.top;
  const pergunta = r.pergunta.anterior ? `${r.pergunta.pergunta} (anterior: ${r.pergunta.anterior})` : r.pergunta.pergunta;
  linhas.push(
    [
      r.pergunta.id,
      r.pergunta.categoria,
      r.pergunta.perfilId,
      celula(pergunta),
      r.pergunta.esperado ?? 'sem certeza',
      primeiro ? `${primeiro.item.id} (${fmt(primeiro.similaridade)})` : '-',
      resto.map(({ item, similaridade }) => `${item.id} (${fmt(similaridade)})`).join(', ') || '-',
      r.pergunta.esperado === null ? 'n/a' : r.hit3 ? 'sim' : 'não',
    ].join(' | ').replace(/^/, '| ') + ' |',
  );
}
linhas.push('');

linhas.push('## Todas as perguntas', '', '| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |', '| --- | --- | --- | --- | --- | --- |');
for (const r of resultados) {
  const primeiro = r.top[0];
  linhas.push(
    `| ${r.pergunta.id} | ${r.pergunta.esperado ?? 'sem certeza'} | ${primeiro?.item.id ?? '-'} | ${fmt(primeiro?.similaridade ?? 0)} | ${r.usouAnterior ? 'sim' : 'não'} | ${r.acertou ? 'acertou' : 'errou'} |`,
  );
}

const relatorio = linhas.join('\n');
console.log(relatorio);

const indiceSalvar = process.argv.indexOf('--salvar');
if (indiceSalvar !== -1) {
  const destino = resolve(raiz, process.argv[indiceSalvar + 1] ?? 'docs/avaliacao/busca-tfidf.md');
  const cabecalho = [
    '# Avaliação da busca · linha de base (TF-IDF)',
    '',
    `Gerado por \`npm run avaliar:busca\` em ${new Date().toISOString().slice(0, 10)}, sobre \`test/avaliacao/perguntas.json\`.`,
    'A busca é a atual (TF-IDF com cosseno, `src/esteira/busca.ts`), com o filtro de perfil e a nova tentativa juntando a pergunta anterior, como no pipeline. Sem rede e sem Claude.',
    '',
  ].join('\n');
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, `${cabecalho}\n${relatorio}\n`, 'utf8');
  console.log(`\nRelatório salvo em ${destino}`);
}
