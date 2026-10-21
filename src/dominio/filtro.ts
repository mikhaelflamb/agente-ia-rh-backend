import type { ItemBase, Perfil, Publico } from './tipos.js';

// Campo ausente no público = aceita qualquer valor
function aceita<T>(permitidos: T[] | undefined, valor: T): boolean {
  return permitidos === undefined || permitidos.includes(valor);
}

function publicoCasa(publico: Publico, perfil: Perfil): boolean {
  if (!perfil.cadastrado) return false;
  return (
    aceita(publico.contratos, perfil.contrato) &&
    aceita(publico.niveis, perfil.nivel) &&
    aceita(publico.areas, perfil.area) &&
    aceita(publico.unidades, perfil.unidade)
  );
}

/** Itens da base que o perfil pode receber. Número não cadastrado não recebe nenhum. */
export function itensParaPerfil(perfil: Perfil, itens: ItemBase[]): ItemBase[] {
  return itens.filter((item) => publicoCasa(item.publico, perfil));
}
