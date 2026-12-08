import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { itens, temas, validar, verificarTemas } from '../src/data/loader.js';
import type { ItemBase, Tema } from '../src/domain/types.js';

// Validação dos JSON da pasta data na subida: mensagem com id e posição, e tema de cada item em topics.json

const schema = z.array(
  z.object({ id: z.string().min(1), revisadoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use AAAA-MM-DD') }),
);

describe('validar', () => {
  it('a mensagem traz o id do item e a posição no array', () => {
    const dados = [
      { id: 'va-operadora', revisadoEm: '2026-01-10' },
      { id: 'va-valor', revisadoEm: '10/01/2026' },
    ];
    expect(() => validar('base.json', schema, dados)).toThrow(
      'Arquivo src/data/base.json fora do formato:\n- item va-valor [1].revisadoEm: use AAAA-MM-DD',
    );
  });

  it('em employees.json, o rótulo é "perfil"', () => {
    expect(() => validar('employees.json', schema, [{ id: 'bruno', revisadoEm: 'x' }], 'perfil')).toThrow(
      '- perfil bruno [0].revisadoEm',
    );
  });

  it('sem id válido, mostra só a posição; lista todos os campos inválidos', () => {
    const erro = () => validar('base.json', schema, [{ revisadoEm: 'x' }, { id: '', revisadoEm: '2026-01-10' }]);
    expect(erro).toThrow(
      /^Arquivo src\/data\/base\.json fora do formato:\n- \[0\]\.id: .+\n- \[0\]\.revisadoEm: use AAAA-MM-DD\n- \[1\]\.id: /,
    );
  });

  it('dados válidos voltam sem alteração', () => {
    const dados = [{ id: 'a', revisadoEm: '2026-01-10' }];
    expect(validar('base.json', schema, dados)).toEqual(dados);
  });
});

describe('verificarTemas', () => {
  const item = (id: string, tema: string) => ({ ...itens[0], id, tema }) as ItemBase;
  const tema = (nome: string, termos?: string[]): Tema => ({ ordem: 1, nome, situacao: 'piloto', termos });

  it('a base e os temas reais passam', () => {
    expect(() => verificarTemas(itens, temas)).not.toThrow();
  });

  it('tema que não existe em topics.json falha com o id do item e o nome do tema', () => {
    expect(() =>
      verificarTemas([item('va-x', 'Vale Refeicao')], [tema('Vale Alimentação / Refeição', ['vale'])]),
    ).toThrow(
      'Arquivo src/data/base.json com tema inválido:\n- item va-x [0] usa o tema "Vale Refeicao", que não existe em topics.json',
    );
  });

  it.each([
    ['sem o campo termos', undefined],
    ['com termos vazio', []],
  ])('tema %s falha', (_caso, termos) => {
    expect(() => verificarTemas([item('day-off-1', 'Day Off')], [tema('Day Off', termos)])).toThrow(
      '- item day-off-1 [0] usa o tema "Day Off", que não tem termos em topics.json',
    );
  });

  it('junta todos os itens com problema numa só mensagem', () => {
    const temasTeste = [tema('Day Off')];
    expect(() => verificarTemas([item('a', 'Day Off'), item('b', 'Inexistente')], temasTeste)).toThrow(
      /item a \[0\].*\n- item b \[1\]/,
    );
  });
});
