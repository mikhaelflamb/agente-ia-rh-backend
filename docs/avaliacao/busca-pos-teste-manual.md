# Avaliação da busca · híbrida, depois do teste manual

Mesma avaliação de `busca-hibrida.md` (rodada final), com as perguntas do teste manual no conjunto e duas mudanças:
- a camada 6 só dá resposta pronta se a pergunta citar o tema do item (termos em `temas.json`);
- dado pessoal e condução saem da avaliação da busca, porque a camada 4 os resolve antes (ver `ponta-a-ponta.md`).

Meta mantida e atendida: 0 respostas prontas com o item errado. A trava de tema leva uma resposta pronta certa do híbrido (23 → 22) para a camada 7.

Gerado por `npm run avaliar:busca` (RETRIEVER=hibrido) em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
A busca é a híbrida (TF-IDF + embeddings `Xenova/multilingual-e5-small` por Reciprocal Rank Fusion), comparada com os dois modos, com o filtro de perfil, como no pipeline. Sem Claude.

Perguntas: 88 (74 com resposta na base, 14 sem resposta). Fora desta avaliação: 6 de dado pessoal ou condução, que a camada 4 resolve antes da busca (ver avaliar:ponta-a-ponta).

## Comparação lado a lado

| Métrica | tfidf | hibrido |
| --- | --- | --- |
| hit@1 (com resposta) | 70/74 (94.6%) | 69/74 (93.2%) |
| hit@3 (com resposta) | 74/74 (100.0%) | 73/74 (98.6%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 69/74 (93.2%) | 68/74 (91.9%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 72/74 (97.3%) | 72/74 (97.3%) |
| Sem resposta abaixo do limiar de geração | 8/14 (57.1%) | 8/14 (57.1%) |
| Resposta aprovada (camada 6) com o item certo | 25 | 22 |
| Resposta aprovada (camada 6) com o item errado | 0 | 0 |

| Categoria | tfidf | hibrido |
| --- | --- | --- |
| direta | 6/6 | 6/6 |
| parafrase | 19/20 | 20/20 |
| digitacao-giria | 20/20 | 19/20 |
| caso-especifico | 12/13 | 12/13 |
| continuacao | 13/15 | 12/15 |
| sem-resposta | 8/14 | 8/14 |

| ID | Esperado | 1º lugar tfidf | 1º lugar hibrido | Mudou |
| --- | --- | --- | --- | --- |
| P06 | va-admissao-valor | va-valor (0.37) | va-admissao-valor (0.98) | passou a acertar |
| P36 | va-admissao-valor | va-admissao-valor (0.71) | va-valor (0.99) | passou a errar |
| P50 | va-disponibilizacao | va-disponibilizacao (0.42) | va-valor (0.99) | passou a errar |

### Três modos

| Métrica | tfidf | embeddings | hibrido |
| --- | --- | --- | --- |
| hit@1 (com resposta) | 70/74 (94.6%) | 61/74 (82.4%) | 69/74 (93.2%) |
| hit@3 (com resposta) | 74/74 (100.0%) | 72/74 (97.3%) | 73/74 (98.6%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 69/74 (93.2%) | 56/74 (75.7%) | 68/74 (91.9%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 72/74 (97.3%) | 62/74 (83.8%) | 72/74 (97.3%) |
| Sem resposta abaixo do limiar de geração | 8/14 (57.1%) | 14/14 (100.0%) | 8/14 (57.1%) |
| Resposta aprovada (camada 6) com o item certo | 25 | 6 | 22 |
| Resposta aprovada (camada 6) com o item errado | 0 | 0 | 0 |

| Categoria | tfidf | embeddings | hibrido |
| --- | --- | --- | --- |
| direta | 6/6 | 6/6 | 6/6 |
| parafrase | 19/20 | 16/20 | 20/20 |
| digitacao-giria | 20/20 | 16/20 | 19/20 |
| caso-especifico | 12/13 | 11/13 | 12/13 |
| continuacao | 13/15 | 12/15 | 12/15 |
| sem-resposta | 8/14 | 14/14 | 8/14 |

## Detalhes: hibrido

Decisões: camada 6 com TF-IDF ≥ 0.55 e o mesmo 1º lugar nos embeddings, fora caso específico e continuação; camada 8 só com TF-IDF < 0.25 e embeddings < 0.89. Score: RRF normalizado (k=60).

| Métrica | Resultado |
| --- | --- |
| hit@1 (com resposta) | 69/74 (93.2%) |
| hit@3 (com resposta) | 73/74 (98.6%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 68/74 (91.9%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 72/74 (97.3%) |
| Sem resposta abaixo do limiar de geração | 8/14 (57.1%) |
| Resposta aprovada (camada 6) com o item certo | 22 |
| Resposta aprovada (camada 6) com o item errado | 0 |

### Por categoria

| Categoria | Perguntas | Acertos | Taxa |
| --- | --- | --- | --- |
| direta | 6 | 6 | 100.0% |
| parafrase | 20 | 20 | 100.0% |
| digitacao-giria | 20 | 19 | 95.0% |
| caso-especifico | 13 | 12 | 92.3% |
| continuacao | 15 | 12 | 80.0% |
| sem-resposta | 14 | 8 | 57.1% |

Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do limiar de geração nas sem resposta.

### Similaridade do 1º lugar

| Grupo | Perguntas | 1º lugar: mínimo / mediana / máximo |
| --- | --- | --- |
| Com resposta, acerto no 1º lugar | 69 | 0.98 / 1.00 / 1.00 |
| Com resposta, erro no 1º lugar | 5 | 0.99 / 0.99 / 1.00 |
| Sem resposta na base | 14 | 0.97 / 0.99 / 1.00 |

### Perguntas que erraram (11)

| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P36 | continuacao | bruno | como falei, nesse caso quanto seria? (anterior: fui admitido depois do dia 15, como fica o ticket) | va-admissao-valor | va-valor (0.99) | va-desconto-ausencia (0.98), ps-cen1 (0.97) | não |
| P37 | continuacao | ana | e quanto custa isso? (anterior: perdi meu cartão do vale) | va-segunda-via | ps-esgo (1.00) | va-segunda-via (0.98), va-valor (0.98) | sim |
| P42 | sem-resposta | ana | quantos dias de férias eu tenho direito por ano? | sem certeza | va-ferias (0.99) | va-admissao-prazo (0.98), va-desconto-ausencia (0.96) | n/a |
| P44 | sem-resposta | carla | a empresa tem seguro de vida? | sem certeza | ps-operadora (0.99) | va-contracheque (0.98), va-operadora (0.98) | n/a |
| P46 | sem-resposta | bruno | como recebo o adicional por tempo de serviço? | sem certeza | va-ferias (0.98) | va-admissao-prazo (0.98), va-admissao-valor (0.97) | n/a |
| P48 | sem-resposta | bruno | como peço reembolso do vale transporte intermunicipal? | sem certeza | va-segunda-via (0.99) | va-valor (0.98), va-admissao-prazo (0.98) | n/a |
| P50 | digitacao-giria | ana | vale refeiçao cai qnd | va-disponibilizacao | va-valor (0.99) | va-disponibilizacao (0.98), va-operadora (0.98) | sim |
| P69 | caso-especifico | carla | vou tirar 30 dias de férias em dezembro, o vale continua? | va-ferias | va-admissao-prazo (0.99) | va-ferias (0.99), va-disponibilizacao (0.95) | sim |
| P72 | continuacao | bruno | e quanto tempo demora? (anterior: perdi meu cartão do ticket) | va-segunda-via | va-admissao-prazo (0.99) | va-segunda-via (0.99), va-valor (0.97) | sim |
| P82 | sem-resposta | bruno | como funciona o banco de horas da empresa? | sem certeza | va-operadora (0.99) | ps-operadora (0.98), va-contracheque (0.98) | n/a |
| P86 | sem-resposta | carla | como faço para pedir demissão? | sem certeza | va-admissao-prazo (0.98) | va-desbloqueio (0.93), va-operadora (0.93) | n/a |

### Todas as perguntas

| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |
| --- | --- | --- | --- | --- | --- |
| P01 | va-valor | va-valor | 1.00 | não | acertou |
| P02 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P03 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P04 | ps-sem-plano | ps-sem-plano | 1.00 | não | acertou |
| P05 | va-contracheque | va-contracheque | 1.00 | não | acertou |
| P06 | va-admissao-valor | va-admissao-valor | 0.98 | não | acertou |
| P07 | ps-cen1 | ps-cen1 | 1.00 | não | acertou |
| P08 | va-valor | va-valor | 1.00 | não | acertou |
| P09 | va-disponibilizacao | va-disponibilizacao | 1.00 | não | acertou |
| P10 | va-segunda-via | va-segunda-via | 0.99 | não | acertou |
| P11 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P12 | va-ferias | va-ferias | 0.99 | não | acertou |
| P13 | ps-operadora | ps-operadora | 0.99 | não | acertou |
| P14 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P15 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P16 | va-admissao-prazo | va-admissao-prazo | 1.00 | não | acertou |
| P17 | va-operadora | va-operadora | 1.00 | não | acertou |
| P18 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P19 | va-valor | va-valor | 1.00 | não | acertou |
| P20 | va-disponibilizacao | va-disponibilizacao | 1.00 | não | acertou |
| P21 | va-segunda-via | va-segunda-via | 0.99 | não | acertou |
| P22 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P23 | va-desconto-ausencia | va-desconto-ausencia | 0.99 | não | acertou |
| P24 | va-ferias | va-ferias | 1.00 | não | acertou |
| P25 | va-modalidade | va-modalidade | 0.99 | não | acertou |
| P26 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P27 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P28 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P29 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P30 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P31 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P32 | va-segunda-via | va-segunda-via | 0.99 | não | acertou |
| P33 | va-ferias | va-ferias | 1.00 | não | acertou |
| P34 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P35 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P36 | va-admissao-valor | va-valor | 0.99 | não | errou |
| P37 | va-segunda-via | ps-esgo | 1.00 | não | errou |
| P38 | ps-operadora | ps-operadora | 0.99 | não | acertou |
| P39 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | sim | acertou |
| P40 | sem certeza | va-admissao-prazo | 1.00 | não | acertou |
| P41 | sem certeza | va-operadora | 0.99 | não | acertou |
| P42 | sem certeza | va-ferias | 0.99 | não | errou |
| P43 | sem certeza | va-operadora | 0.97 | não | acertou |
| P44 | sem certeza | ps-operadora | 0.99 | não | errou |
| P45 | sem certeza | ps-esgo | 1.00 | não | acertou |
| P46 | sem certeza | va-ferias | 0.98 | não | errou |
| P47 | sem certeza | ps-sem-plano | 0.99 | não | acertou |
| P48 | sem certeza | va-segunda-via | 0.99 | não | errou |
| P49 | va-valor | va-valor | 1.00 | não | acertou |
| P50 | va-disponibilizacao | va-valor | 0.99 | não | errou |
| P51 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P52 | va-admissao-prazo | va-admissao-prazo | 1.00 | não | acertou |
| P53 | va-segunda-via | va-segunda-via | 1.00 | não | acertou |
| P54 | va-operadora | va-operadora | 1.00 | não | acertou |
| P55 | va-contracheque | va-contracheque | 1.00 | não | acertou |
| P56 | va-ferias | va-ferias | 1.00 | não | acertou |
| P57 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P58 | ps-operadora | ps-operadora | 1.00 | não | acertou |
| P59 | ps-sem-plano | ps-sem-plano | 1.00 | não | acertou |
| P60 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P61 | va-operadora | va-operadora | 0.99 | não | acertou |
| P62 | va-admissao-prazo | va-admissao-prazo | 1.00 | não | acertou |
| P63 | va-segunda-via | va-segunda-via | 1.00 | não | acertou |
| P64 | va-contracheque | va-contracheque | 1.00 | não | acertou |
| P65 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P66 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P67 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P68 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P69 | va-ferias | va-admissao-prazo | 0.99 | não | errou |
| P70 | va-admissao-prazo | va-admissao-prazo | 0.99 | não | acertou |
| P71 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P72 | va-segunda-via | va-admissao-prazo | 0.99 | não | errou |
| P73 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P74 | va-ferias | va-ferias | 1.00 | não | acertou |
| P75 | ps-cen1 | ps-cen1 | 1.00 | não | acertou |
| P76 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P77 | va-admissao-prazo | va-admissao-prazo | 1.00 | não | acertou |
| P78 | va-segunda-via | va-segunda-via | 1.00 | não | acertou |
| P79 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P80 | va-disponibilizacao | va-disponibilizacao | 1.00 | não | acertou |
| P81 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P82 | sem certeza | va-operadora | 0.99 | não | errou |
| P83 | sem certeza | va-disponibilizacao | 0.98 | não | acertou |
| P85 | sem certeza | va-admissao-prazo | 1.00 | não | acertou |
| P86 | sem certeza | va-admissao-prazo | 0.98 | não | errou |
| P87 | sem certeza | ps-sem-plano | 1.00 | não | acertou |
| P88 | va-operadora | va-operadora | 1.00 | não | acertou |
| P94 | va-admissao-prazo | va-admissao-prazo | 1.00 | não | acertou |
