// Tipos de domínio da base de conhecimento e dos perfis de demonstração

export const NIVEIS = [
  'auxiliar',
  'assistente',
  'encarregado',
  'lider',
  'analista',
  'coordenador',
  'gerente',
  'estagiario',
] as const;
export type Nivel = (typeof NIVEIS)[number];

export const CONTRATOS = ['CLT', 'PJ', 'estagio'] as const;
export type Contrato = (typeof CONTRATOS)[number];

export interface PerfilCadastrado {
  id: string;
  nome: string;
  primeiroNome: string;
  telefone: string;
  cadastrado: true;
  cargo: string;
  nivel: Nivel;
  contrato: Contrato;
  area: string;
  unidade: string;
  /** Dados pedidos na identificação; nunca devem sair pela API */
  confirmacao: { nascimento: string; digitosCpf: string };
  ficticio: true;
}

/** Número que não pertence a nenhum colaborador: não tem perfil */
export interface PerfilNaoCadastrado {
  id: string;
  nome: string;
  telefone: string;
  cadastrado: false;
  ficticio: true;
}

export type Perfil = PerfilCadastrado | PerfilNaoCadastrado;

/** Quem pode receber um item. Campo ausente = todos. */
export interface Publico {
  contratos?: Contrato[];
  niveis?: Nivel[];
  areas?: string[];
  unidades?: string[];
}

export interface ItemBase {
  id: string;
  area: 'DP';
  tema: string;
  perguntaPrincipal: string;
  variacoes: string[];
  respostaAprovada: string;
  publico: Publico;
  sensivel: boolean;
  responsavelRevisao: string;
  /** AAAA-MM-DD */
  revisadoEm: string;
  /** Anotação interna (pendência com o RH): nunca vai para o Claude, o chat ou a API */
  observacao?: string;
}

/** Item como sai na API, sem a anotação interna */
export type ItemPublico = Omit<ItemBase, 'observacao'>;

export interface Tema {
  ordem: number;
  nome: string;
  situacao: 'piloto' | 'a-preencher' | 'aguarda-definicoes';
  /** Palavras que identificam o tema numa pergunta (sem acento, minúsculas): travam a camada 6 e a exceção de dado pessoal */
  termos?: string[];
}
