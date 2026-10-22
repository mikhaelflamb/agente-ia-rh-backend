import { z } from 'zod';
import perfisJson from './perfis.json' with { type: 'json' };
import baseJson from './base.json' with { type: 'json' };
import temasJson from './temas.json' with { type: 'json' };
import { CONTRATOS, NIVEIS } from '../dominio/tipos.js';
import type { ItemBase, Perfil, Tema } from '../dominio/tipos.js';

// Esquemas que validam os JSON na carga: qualquer campo fora do formato derruba a API com mensagem clara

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

function validar<T>(arquivo: string, schema: z.ZodType<T>, dados: unknown): T {
  const resultado = schema.safeParse(dados);
  if (!resultado.success) {
    throw new Error(`Arquivo src/data/${arquivo} fora do formato:\n${z.prettifyError(resultado.error)}`);
  }
  return resultado.data;
}

function semIdsRepetidos(arquivo: string, lista: { id: string }[]) {
  const vistos = new Set<string>();
  for (const { id } of lista) {
    if (vistos.has(id)) throw new Error(`Arquivo src/data/${arquivo}: id repetido "${id}"`);
    vistos.add(id);
  }
}

export const perfis: Perfil[] = validar('perfis.json', z.array(perfilSchema), perfisJson);
export const itens: ItemBase[] = validar('base.json', z.array(itemSchema), baseJson);
export const temas: Tema[] = validar('temas.json', z.array(temaSchema), temasJson).sort(
  (a, b) => a.ordem - b.ordem,
);

semIdsRepetidos('perfis.json', perfis);
semIdsRepetidos('base.json', itens);

export function buscarPerfil(id: string): Perfil | undefined {
  return perfis.find((perfil) => perfil.id === id);
}
