import { z } from 'zod';
import perfisJson from './employees.json' with { type: 'json' };
import baseJson from './base.json' with { type: 'json' };
import temasJson from './topics.json' with { type: 'json' };
import { CONTRATOS, NIVEIS } from '../domain/types.js';
import type { ItemBase, Perfil, Tema } from '../domain/types.js';

// Esquemas que validam os JSON na carga: qualquer campo fora do formato derruba a API com mensagem clara
// (com o id do item e a posição no array, ex.: "item va-valor [12].revisadoEm")

const perfilSchema = z.discriminatedUnion('cadastrado', [
  z.object({
    id: z.string().min(1),
    nome: z.string().min(1),
    primeiroNome: z.string().min(1),
    telefone: z.string().min(1),
    cadastrado: z.literal(true),
    cargo: z.string().min(1),
    nivel: z.enum(NIVEIS),
    contrato: z.enum(CONTRATOS),
    area: z.string().min(1),
    unidade: z.string().min(1),
    confirmacao: z.object({
      nascimento: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/, 'use DD/MM/AAAA'),
      digitosCpf: z.string().regex(/^\d{3}$/, 'use 3 dígitos'),
    }),
    ficticio: z.literal(true),
  }),
  z.object({
    id: z.string().min(1),
    nome: z.string().min(1),
    telefone: z.string().min(1),
    cadastrado: z.literal(false),
    ficticio: z.literal(true),
  }),
]);

const itemSchema = z.object({
  id: z.string().min(1),
  area: z.literal('DP'),
  tema: z.string().min(1),
  perguntaPrincipal: z.string().min(1),
  variacoes: z.array(z.string().min(1)),
  respostaAprovada: z.string().min(1),
  publico: z.object({
    contratos: z.array(z.enum(CONTRATOS)).optional(),
    niveis: z.array(z.enum(NIVEIS)).optional(),
    areas: z.array(z.string()).optional(),
    unidades: z.array(z.string()).optional(),
  }),
  sensivel: z.boolean(),
  responsavelRevisao: z.string().min(1),
  revisadoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use AAAA-MM-DD'),
  observacao: z.string().optional(),
});

const temaSchema = z.object({
  ordem: z.number().int().positive(),
  nome: z.string().min(1),
  situacao: z.enum(['piloto', 'a-preencher', 'aguarda-definicoes']),
  termos: z.array(z.string().min(1)).optional(),
});

/** "[12].revisadoEm" a partir do caminho do zod */
function caminhoDe(caminho: PropertyKey[]): string {
  return (
    caminho
      .map((parte) => (typeof parte === 'number' ? `[${parte}]` : `.${String(parte)}`))
      .join('')
      .replace(/^\./, '') || '(raiz)'
  );
}

/** Id do elemento na posição, nos dados ainda não validados (sem id válido, undefined) */
function idNaPosicao(dados: unknown, posicao: PropertyKey | undefined): string | undefined {
  if (!Array.isArray(dados) || typeof posicao !== 'number') return undefined;
  const elemento: unknown = dados[posicao];
  if (typeof elemento !== 'object' || elemento === null || !('id' in elemento)) return undefined;
  return typeof elemento.id === 'string' && elemento.id ? elemento.id : undefined;
}

/** Valida um JSON da pasta data; o erro lista cada campo inválido com o id do elemento ("item"/"perfil") e a posição */
export function validar<T>(arquivo: string, schema: z.ZodType<T>, dados: unknown, rotulo = 'item'): T {
  const resultado = schema.safeParse(dados);
  if (!resultado.success) {
    const linhas = resultado.error.issues.map((problema) => {
      const id = idNaPosicao(dados, problema.path[0]);
      return `- ${id ? `${rotulo} ${id} ` : ''}${caminhoDe(problema.path)}: ${problema.message}`;
    });
    throw new Error(`Arquivo src/data/${arquivo} fora do formato:\n${linhas.join('\n')}`);
  }
  return resultado.data;
}

/** Todo item usa um tema de topics.json com ao menos um termo: a trava da camada 6 (mencionaTema) depende deles */
export function verificarTemas(itens: ItemBase[], temas: Tema[]) {
  const porNome = new Map(temas.map((tema) => [tema.nome, tema]));
  const erros = itens.flatMap(({ id, tema }, posicao) => {
    const encontrado = porNome.get(tema);
    if (!encontrado) return [`- item ${id} [${posicao}] usa o tema "${tema}", que não existe em topics.json`];
    if (!encontrado.termos?.length) {
      return [
        `- item ${id} [${posicao}] usa o tema "${tema}", que não tem termos em topics.json (a trava da camada 6 depende deles)`,
      ];
    }
    return [];
  });
  if (erros.length > 0) throw new Error(`Arquivo src/data/base.json com tema inválido:\n${erros.join('\n')}`);
}

function semIdsRepetidos(arquivo: string, lista: { id: string }[]) {
  const vistos = new Set<string>();
  for (const { id } of lista) {
    if (vistos.has(id)) throw new Error(`Arquivo src/data/${arquivo}: id repetido "${id}"`);
    vistos.add(id);
  }
}

export const perfis: Perfil[] = validar('employees.json', z.array(perfilSchema), perfisJson, 'perfil');
export const itens: ItemBase[] = validar('base.json', z.array(itemSchema), baseJson);
export const temas: Tema[] = validar('topics.json', z.array(temaSchema), temasJson).sort(
  (a, b) => a.ordem - b.ordem,
);

semIdsRepetidos('employees.json', perfis);
semIdsRepetidos('base.json', itens);
verificarTemas(itens, temas);

export function buscarPerfil(id: string): Perfil | undefined {
  return perfis.find((perfil) => perfil.id === id);
}
