# Trechos da camada 7 por margem (quarto teste manual)

Mudança: a camada 7 deixou de enviar sempre os 3 primeiros itens relevantes. Agora envia os 3 primeiros e os seguintes com score a até `MARGEM_TRECHOS` (0,05) do 1º, até `MAX_TRECHOS` (5). O critério `relevante` do híbrido, que também era um corte fixo nos 3 primeiros, usa a mesma regra (`dentroDaMargem` em `src/esteira/busca.ts`). Junto: 3 variações novas em va-desconto-ausencia e va-admissao-valor e o reforço no prompt para separar admissão no meio do mês e faltas.

Motivo: "O valor do vale sofre desconto se eu trabalhar por apenas 15 dias?" (Bruno) tinha va-contracheque 0,992, va-valor 0,977 e va-admissao-prazo 0,968 marcados como relevantes; va-desconto-ausencia (0,940) e va-admissao-valor (0,932) ficavam de fora, o Claude respondia com confiança baixa e a pergunta virava lacuna.

Limiares, fusão, regra da camada 6 e índice não mudaram. Rodadas em 26/10/2026, `RETRIEVER=hibrido`, `claude-haiku-5-5`.

## Avaliação da busca (`npm run avaliar:busca`, híbrido)

| Métrica | Antes | Depois |
| --- | --- | --- |
| hit@1 (com resposta) | 70/75 (93,3%) | 71/75 (94,7%) |
| hit@3 (com resposta) | 74/75 (98,7%) | 74/75 (98,7%) |
| Item certo entre os trechos enviados (camada 7 recebe) | 73/75 (97,3%) | 73/75 (97,3%) |
| Sem resposta abaixo do limiar de geração | 11/19 (57,9%) | 9/19 (47,4%) |
| Resposta aprovada (camada 6) com o item certo | 22 | 22 |
| Resposta aprovada (camada 6) com o item errado | 0 | 0 |

P69 ("vou tirar 30 dias de férias em dezembro, o vale continua?") passou a acertar. As variações com "trabalhar … dias" aproximaram P85 ("posso trabalhar de casa alguns dias?") e P98 ("Eu tenho que trabalhar em feriados?") de va-desconto-ausencia: as duas passaram do limiar de geração na busca. De ponta a ponta, as duas continuam na camada 8 (P98 pela lista de assuntos sem conteúdo, sem chamar o Claude; P85 com o Claude devolvendo confiança baixa, a um custo de US$ 0,00046).

## Ponta a ponta (`npm run avaliar:ponta-a-ponta`)

| Métrica | Antes | Depois |
| --- | --- | --- |
| Sem resposta que terminaram na camada 8 | 19/19 | 19/19 |
| Com resposta com o item certo (camadas 6 ou 7) | 25/26 | 25/26 (P72, igual ao antes) |
| Dado pessoal e condução na camada 4 | 8/8 | 8/8 |
| Respostas prontas (camada 6) com o item errado | 0 | 0 |
| Respostas geradas pelo Claude na pergunta avaliada | 19 | 20 (P85) |
| Tokens médios por resposta gerada (entrada / saída) | 2653 / 277 | 2864 / 270 |
| Custo total da rodada | US$ 0,005392 | US$ 0,005783 |
| Custo médio por pergunta | US$ 0,000102 | US$ 0,000109 |

A entrada subiu cerca de 8% por resposta (mais trechos quando há itens quase empatados), e o custo médio por pergunta subiu cerca de 7%.
