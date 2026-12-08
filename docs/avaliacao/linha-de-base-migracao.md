# Linha de base da migração para inglês

Referência para conferir, a cada etapa da migração (ver [glossário](../glossario.md), seção "Regra de idioma"), que o comportamento não mudou. A busca precisa continuar idêntica: mesmos números e mesmo item em 1º lugar em cada pergunta.

## Ponto de partida

| Campo | Valor |
| --- | --- |
| Commit de partida | `0caf00c` (Merge pull request #1, `feature/etapa-0-trabalho-pendente`) |
| Etapa | 1: glossário, regra de idioma no CLAUDE.md e redes de segurança, sem renomear código |
| Data da medição | ____/____/______ |
| Quem mediu | ______________________ |

## Testes

As contagens de "antes" são do código no commit de partida, sem os testes novos da etapa 1. No levantamento de 08/12/2026, a saída foi de 347 testes em 25 arquivos no `npm test` e de 209 testes em 15 arquivos no `npm run test:rotas`. Confirme com a contagem da sua máquina.

| Comando | Antes da etapa 1 | Depois da etapa 1 | Resultado |
| --- | --- | --- | --- |
| `npm run typecheck` | — | — | ______ (sem erros?) |
| `npm run lint` | — | — | ______ (sem erros?) |
| `npm test` | ____ testes / ____ arquivos | ____ testes / ____ arquivos | ______ (todos passaram?) |
| `npm run test:rotas` | ____ testes / ____ arquivos | ____ testes / ____ arquivos | ______ (todos passaram?) |

Testes novos da etapa 1:

- `test/rotas/api-contract.test.ts`: conjunto exato de chaves de cada resposta da API, como ela devolve hoje (em português).
- `test/prompt-contract.test.ts`: o prompt de sistema cita a ferramenta, os campos da saída e os temas internos.
- `test/env-example.test.ts`: o `.env.example` tem as mesmas variáveis do `env.ts`.
- `test/legacy-env.test.ts`: aviso de nomes antigos de variáveis de ambiente.

## Busca (`npm run avaliar:busca`, `RETRIEVER=hibrido`)

Relatório completo: [linha-de-base-busca.md](linha-de-base-busca.md), gerado com o comando da seção "Como repetir".

Números registrados antes da migração (coluna "Depois" de [margem-trechos.md](margem-trechos.md), rodada de 26/10/2026), para comparar:

| Métrica | Registrado (26/10/2026) | Medido na etapa 1 | Igual? |
| --- | --- | --- | --- |
| hit@1 (com resposta) | 71/75 (94,7%) | ________ | ____ |
| hit@3 (com resposta) | 74/75 (98,7%) | ________ | ____ |
| Item certo entre os trechos enviados (camada 7 recebe) | 73/75 (97,3%) | ________ | ____ |
| Sem resposta abaixo do limiar de geração | 9/19 (47,4%) | ________ | ____ |
| Resposta aprovada (camada 6) com o item certo | 22 | ________ | ____ |
| Resposta aprovada (camada 6) com o item errado | 0 | ________ | ____ |

Se algum número for diferente do registrado, a etapa 1 não pode seguir: a etapa não muda a busca, então a diferença vem de outro lugar (base, índice, modelo de embeddings ou ambiente) e precisa ser explicada antes.

Nas etapas seguintes, compare também a tabela "Todas as perguntas" do relatório, linha a linha (mesmo item em 1º lugar e mesma marcação em cada pergunta).

## Ponta a ponta (`npm run avaliar:ponta-a-ponta`)

Não roda na etapa 1: chama o Claude de verdade (custo de cerca de US$ 0,006 por rodada). Referência: [ponta-a-ponta.md](ponta-a-ponta.md), gerado em 2026-10-26, no commit `a715833`, com `RETRIEVER=hibrido` e `claude-haiku-5-5`, sobre 53 perguntas.

| Métrica | Registrado (a715833) |
| --- | --- |
| Sem resposta que terminaram na camada 8 | 19/19 (100,0%) |
| Sem resposta que não receberam conteúdo da base | 19/19 (100,0%) |
| Com resposta respondidas com o item certo (camadas 6 ou 7) | 24/26 (92,3%) |
| Dado pessoal e condução resolvidos na camada 4, sem item da base | 8/8 (100,0%) |
| Respostas prontas (camada 6) com o item errado | 0 |
| Respostas da camada 7 fora do Claude (fallback ou orçamento) | 0 |
| Custo total da rodada | US$ 0,005512 |

As respostas da camada 7 variam entre rodadas (o Claude não é determinístico: P76 oscila entre as camadas 7 e 8). Compare as métricas, não o texto. Rode de novo nas etapas que mexem no prompt, na saída do Claude ou na esteira.

## Como repetir

No PowerShell, na pasta do back-end:

```powershell
npm run typecheck
npm run lint
npm test
npm run test:rotas
$env:RETRIEVER = 'hibrido'; npm run avaliar:busca -- --salvar docs/avaliacao/linha-de-base-busca.md; Remove-Item Env:RETRIEVER
```

O `$env:RETRIEVER` vale só para a sessão do terminal e tem prioridade sobre o `.env` (o `dotenv` não sobrescreve variável já definida). O `Remove-Item` limpa a variável no fim.

A busca com embeddings usa o modelo local em `.cache/` (baixado na primeira vez) e não chama o Claude.
