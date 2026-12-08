// Caminhos das chaves de um valor JSON, para os testes de contrato da API.
// Objeto: "a" e "a.b". Lista: "a[].b", juntando as chaves de todos os elementos (a lista em si aparece como "a").
// Lista vazia não mostra as chaves dos elementos: o cenário do teste precisa ter ao menos um.
// Os caminhos saem ordenados e sem repetição, para comparar com toEqual.

export function keyPaths(value: unknown): string[] {
  const paths = new Set<string>();
  collect(value, '', paths);
  return [...paths].sort();
}

function collect(value: unknown, prefix: string, paths: Set<string>) {
  if (Array.isArray(value)) {
    for (const element of value) collect(element, `${prefix}[]`, paths);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    paths.add(path);
    collect(child, path, paths);
  }
}
