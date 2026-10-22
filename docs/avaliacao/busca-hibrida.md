# Avaliação da busca · híbrida

Gerado por `npm run avaliar:busca` (RETRIEVER=hibrido) em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
A busca é a híbrida (TF-IDF + embeddings `Xenova/multilingual-e5-small` por Reciprocal Rank Fusion), comparada com os dois modos, com o filtro de perfil, como no pipeline. Sem Claude.

## Decisão

**O padrão continua `RETRIEVER=tfidf`.** O híbrido fica disponível com `RETRIEVER=hibrido`.

O que mudou desde a avaliação anterior:
- o conjunto passou de 48 para 88 perguntas (20 de gíria e digitação, 15 continuações, 15 sem resposta);
- o índice dos embeddings deixou de ter a resposta aprovada (só pergunta principal e variações);
- uma métrica nova, "item certo entre os 3 primeiros acima do limiar", mede o que a camada 7 recebe de fato. No híbrido, o Claude recebe os 3 primeiros da fusão e escolhe, então essa é a medida de "chegar à esteira".

| Critério para virar padrão | Meta | Híbrido | Resultado |
| --- | --- | --- | --- |
| Acerto entre os 3 primeiros (hit@3) | ≥ 95% | 94,5% (69/73) | não atende, por 1 pergunta |
| Pergunta com resposta que chega à esteira (camada 7 recebe o item certo) | ≥ 85% | 91,8% (67/73) | atende |
| Perguntas sem resposta barradas | 15/15 | 10/15 | não atende |

- **O híbrido é o melhor no acerto no 1º lugar** (83,6% contra 76,7% do TF-IDF e 74,0% dos embeddings) e no que a camada 7 recebe (91,8% contra 80,8% e 74,0%).
- **A camada 6 não piorou nem melhorou:** 27 respostas aprovadas certas e 4 erradas, as mesmas do TF-IDF. Nesses 4 casos, o 1º do TF-IDF também está entre os 3 primeiros dos embeddings, então a concordância não barrou.
- **Perguntas sem resposta:** pela regra pedida, a camada 8 sem Claude só acontece quando os dois buscadores ficam abaixo dos próprios limiares. Assim, o híbrido nunca barra mais que o TF-IDF sozinho, que deixa passar 5 das 15 (scores de 0,25 a 0,37). Essas perguntas iriam ao Claude com 3 trechos, e ele tem de devolver confiança baixa; a conferência de `itensUsados` continua valendo.
- **Simulação** (só para este relatório): decidindo a camada 8 só pelos embeddings, as 15 sem resposta ficam barradas, mas só 68,5% das perguntas com resposta chegam à esteira. Nenhuma variante testada atende os três critérios ao mesmo tempo.
- **Embeddings sem a resposta aprovada no índice:** hit@3 subiu para 98,6% e as 15 sem resposta ficam abaixo de 0,89. Mas a faixa de score continua sobreposta (acertos de 0,86 a 0,96, sem resposta de 0,82 a 0,88), e só 63% das perguntas com resposta chegam à esteira. O limiar de 0,89 continua o mesmo, porque a distribuição não mudou.
- **Erro conhecido do híbrido:** P07 ("meu convênio é qual?") fica sem o plano do perfil nos 3 primeiros. Os dois buscadores põem `ps-operadora` em 1º lugar.

Próximos passos sugeridos: barrar perguntas sem resposta por um sinal próprio (ex.: o Claude devolver confiança 0, que já acontece, ou uma lista de temas fora da base) em vez de depender só do limiar; e mais variações na base para os itens de plano de saúde.

Perguntas: 88 (73 com resposta na base, 15 sem resposta).

## Comparação lado a lado

| Métrica | tfidf | hibrido |
| --- | --- | --- |
| hit@1 (com resposta) | 56/73 (76.7%) | 61/73 (83.6%) |
| hit@3 (com resposta) | 65/73 (89.0%) | 69/73 (94.5%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 53/73 (72.6%) | 59/73 (80.8%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 59/73 (80.8%) | 67/73 (91.8%) |
| Sem resposta abaixo do limiar de geração | 10/15 (66.7%) | 10/15 (66.7%) |
| Resposta aprovada (camada 6) com o item certo | 27 | 27 |
| Resposta aprovada (camada 6) com o item errado | 4 | 4 |

| Categoria | tfidf | hibrido |
| --- | --- | --- |
| direta | 6/6 | 6/6 |
| parafrase | 12/19 | 15/19 |
| digitacao-giria | 15/20 | 15/20 |
| caso-especifico | 10/13 | 12/13 |
| continuacao | 13/15 | 13/15 |
| sem-resposta | 10/15 | 10/15 |

| ID | Esperado | 1º lugar tfidf | 1º lugar hibrido | Mudou |
| --- | --- | --- | --- | --- |
| P06 | va-admissao-valor | va-disponibilizacao (0.35) | va-admissao-valor (0.99) | passou a acertar |
| P09 | va-disponibilizacao | va-operadora (0.17) | va-disponibilizacao (0.98) | passou a acertar |
| P32 | va-segunda-via | ps-cen1 (0.40) | va-segunda-via (0.98) | passou a acertar |
| P63 | va-segunda-via | va-admissao-prazo (0.25) | va-segunda-via (0.98) | passou a acertar |
| P68 | va-desconto-ausencia | va-valor (0.34) | va-desconto-ausencia (0.99) | passou a acertar |

### Três modos

| Métrica | tfidf | embeddings | hibrido |
| --- | --- | --- | --- |
| hit@1 (com resposta) | 56/73 (76.7%) | 54/73 (74.0%) | 61/73 (83.6%) |
| hit@3 (com resposta) | 65/73 (89.0%) | 72/73 (98.6%) | 69/73 (94.5%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 53/73 (72.6%) | 46/73 (63.0%) | 59/73 (80.8%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 59/73 (80.8%) | 54/73 (74.0%) | 67/73 (91.8%) |
| Sem resposta abaixo do limiar de geração | 10/15 (66.7%) | 15/15 (100.0%) | 10/15 (66.7%) |
| Resposta aprovada (camada 6) com o item certo | 27 | 5 | 27 |
| Resposta aprovada (camada 6) com o item errado | 4 | 0 | 4 |

| Categoria | tfidf | embeddings | hibrido |
| --- | --- | --- | --- |
| direta | 6/6 | 6/6 | 6/6 |
| parafrase | 12/19 | 14/19 | 15/19 |
| digitacao-giria | 15/20 | 14/20 | 15/20 |
| caso-especifico | 10/13 | 9/13 | 12/13 |
| continuacao | 13/15 | 11/15 | 13/15 |
| sem-resposta | 10/15 | 15/15 | 10/15 |

## Detalhes: hibrido

Decisões: camada 6 com TF-IDF ≥ 0.55 e concordância dos embeddings (1º do TF-IDF entre os 3 primeiros); camada 8 só com TF-IDF < 0.25 e embeddings < 0.89. Score: RRF normalizado (k=60).

| Métrica | Resultado |
| --- | --- |
| hit@1 (com resposta) | 61/73 (83.6%) |
| hit@3 (com resposta) | 69/73 (94.5%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 59/73 (80.8%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 67/73 (91.8%) |
| Sem resposta abaixo do limiar de geração | 10/15 (66.7%) |
| Resposta aprovada (camada 6) com o item certo | 27 |
| Resposta aprovada (camada 6) com o item errado | 4 |

### Por categoria

| Categoria | Perguntas | Acertos | Taxa |
| --- | --- | --- | --- |
| direta | 6 | 6 | 100.0% |
| parafrase | 19 | 15 | 78.9% |
| digitacao-giria | 20 | 15 | 75.0% |
| caso-especifico | 13 | 12 | 92.3% |
| continuacao | 15 | 13 | 86.7% |
| sem-resposta | 15 | 10 | 66.7% |

Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do limiar de geração nas sem resposta.

### Similaridade do 1º lugar

| Grupo | Perguntas | 1º lugar: mínimo / mediana / máximo |
| --- | --- | --- |
| Com resposta, acerto no 1º lugar | 61 | 0.98 / 1.00 / 1.00 |
| Com resposta, erro no 1º lugar | 12 | 0.99 / 1.00 / 1.00 |
| Sem resposta na base | 15 | 0.98 / 0.99 / 1.00 |

### Perguntas que erraram (17)

| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P07 | parafrase | bruno | meu convênio é qual? | ps-cen1 | ps-operadora (1.00) | va-operadora (0.98), va-modalidade (0.95) | não |
| P19 | digitacao-giria | bruno | qnto cai no vr | va-valor | va-operadora (1.00) | va-valor (0.98), va-disponibilizacao (0.97) | sim |
| P22 | digitacao-giria | carla | qual o meu convenio medico | ps-nqc3 | ps-operadora (1.00) | va-operadora (0.97), va-modalidade (0.95) | não |
| P30 | caso-especifico | ana | faltei 2 dias esse mês, quanto vão tirar do meu vale? | va-desconto-ausencia | va-valor (1.00) | va-disponibilizacao (0.97), va-segunda-via (0.95) | não |
| P37 | continuacao | ana | e quanto custa isso? (anterior: perdi meu cartão do vale) | va-segunda-via | ps-esgo (1.00) | va-segunda-via (0.98), va-valor (0.98) | sim |
| P44 | sem-resposta | carla | a empresa tem seguro de vida? | sem certeza | va-operadora (0.99) | ps-operadora (0.99), va-modalidade (0.94) | n/a |
| P48 | sem-resposta | bruno | como peço reembolso do vale transporte intermunicipal? | sem certeza | va-segunda-via (1.00) | va-valor (0.98), va-operadora (0.97) | n/a |
| P52 | digitacao-giria | bruno | pq ainda n chegou meu cartao do vr? entrei semana passada | va-admissao-prazo | va-operadora (0.99) | va-admissao-valor (0.98), va-admissao-prazo (0.96) | sim |
| P55 | digitacao-giria | carla | desconta algo do va no meu contra cheque? | va-contracheque | va-desconto-ausencia (0.99) | va-contracheque (0.98), ps-nqc3 (0.97) | sim |
| P57 | digitacao-giria | bruno | faltei ontem, vai descontar do vr? | va-desconto-ausencia | va-operadora (0.99) | va-desconto-ausencia (0.97), va-disponibilizacao (0.94) | sim |
| P62 | parafrase | carla | em quantos dias o cartão fica pronto depois que eu começo? | va-admissao-prazo | va-admissao-valor (0.99) | va-admissao-prazo (0.97), va-desbloqueio (0.97) | sim |
| P64 | parafrase | bruno | a empresa cobra alguma coisa de mim pelo vale alimentação? | va-contracheque | va-operadora (0.99) | va-contracheque (0.98), va-disponibilizacao (0.97) | sim |
| P65 | parafrase | carla | meu plano médico é nacional ou regional? | ps-nqc3 | ps-operadora (0.99) | ps-nqc3 (0.99), va-operadora (0.97) | sim |
| P72 | continuacao | bruno | e quanto tempo demora? (anterior: perdi meu cartão do ticket) | va-segunda-via | va-admissao-prazo (1.00) | va-valor (0.98), ps-cen1 (0.96) | não |
| P82 | sem-resposta | bruno | como funciona o banco de horas da empresa? | sem certeza | va-operadora (1.00) | ps-operadora (0.98), va-modalidade (0.93) | n/a |
| P84 | sem-resposta | ana | quando sai o 13º salário? | sem certeza | ps-esgo (1.00) | va-contracheque (0.98), va-disponibilizacao (0.98) | n/a |
| P86 | sem-resposta | carla | como faço para pedir demissão? | sem certeza | va-admissao-prazo (0.98) | va-desbloqueio (0.93), va-operadora (0.93) | n/a |

### Todas as perguntas

| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |
| --- | --- | --- | --- | --- | --- |
| P01 | va-valor | va-valor | 1.00 | não | acertou |
| P02 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P03 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P04 | ps-sem-plano | ps-sem-plano | 1.00 | não | acertou |
| P05 | va-contracheque | va-contracheque | 1.00 | não | acertou |
| P06 | va-admissao-valor | va-admissao-valor | 0.99 | não | acertou |
| P07 | ps-cen1 | ps-operadora | 1.00 | não | errou |
| P08 | va-valor | va-valor | 1.00 | não | acertou |
| P09 | va-disponibilizacao | va-disponibilizacao | 0.98 | não | acertou |
| P10 | va-segunda-via | va-segunda-via | 0.99 | não | acertou |
| P11 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P12 | va-ferias | va-ferias | 0.99 | não | acertou |
| P13 | ps-operadora | ps-operadora | 1.00 | não | acertou |
| P14 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P15 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P16 | va-admissao-prazo | va-admissao-prazo | 1.00 | não | acertou |
| P17 | va-operadora | va-operadora | 1.00 | não | acertou |
| P18 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P19 | va-valor | va-operadora | 1.00 | não | errou |
| P20 | va-disponibilizacao | va-disponibilizacao | 1.00 | não | acertou |
| P21 | va-segunda-via | va-segunda-via | 0.99 | não | acertou |
| P22 | ps-nqc3 | ps-operadora | 1.00 | não | errou |
| P23 | va-desconto-ausencia | va-desconto-ausencia | 0.99 | não | acertou |
| P24 | va-ferias | va-ferias | 1.00 | não | acertou |
| P25 | va-modalidade | va-modalidade | 0.99 | não | acertou |
| P26 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P27 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P28 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P29 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P30 | va-desconto-ausencia | va-valor | 1.00 | não | errou |
| P31 | ps-nqc3 | ps-nqc3 | 0.99 | não | acertou |
| P32 | va-segunda-via | va-segunda-via | 0.98 | não | acertou |
| P33 | va-ferias | va-ferias | 1.00 | não | acertou |
| P34 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P35 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P36 | va-admissao-valor | va-admissao-valor | 1.00 | sim | acertou |
| P37 | va-segunda-via | ps-esgo | 1.00 | não | errou |
| P38 | ps-operadora | ps-operadora | 0.99 | não | acertou |
| P39 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | sim | acertou |
| P40 | sem certeza | va-valor | 0.99 | não | acertou |
| P41 | sem certeza | va-operadora | 0.99 | não | acertou |
| P42 | sem certeza | va-ferias | 1.00 | não | acertou |
| P43 | sem certeza | va-operadora | 0.98 | não | acertou |
| P44 | sem certeza | va-operadora | 0.99 | não | errou |
| P45 | sem certeza | ps-esgo | 1.00 | não | acertou |
| P46 | sem certeza | va-ferias | 0.99 | não | acertou |
| P47 | sem certeza | ps-sem-plano | 0.99 | não | acertou |
| P48 | sem certeza | va-segunda-via | 1.00 | não | errou |
| P49 | va-valor | va-valor | 1.00 | não | acertou |
| P50 | va-disponibilizacao | va-disponibilizacao | 0.98 | não | acertou |
| P51 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P52 | va-admissao-prazo | va-operadora | 0.99 | não | errou |
| P53 | va-segunda-via | va-segunda-via | 1.00 | não | acertou |
| P54 | va-operadora | va-operadora | 1.00 | não | acertou |
| P55 | va-contracheque | va-desconto-ausencia | 0.99 | não | errou |
| P56 | va-ferias | va-ferias | 1.00 | não | acertou |
| P57 | va-desconto-ausencia | va-operadora | 0.99 | não | errou |
| P58 | ps-operadora | ps-operadora | 1.00 | não | acertou |
| P59 | ps-sem-plano | ps-sem-plano | 1.00 | não | acertou |
| P60 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P61 | va-operadora | va-operadora | 0.99 | não | acertou |
| P62 | va-admissao-prazo | va-admissao-valor | 0.99 | não | errou |
| P63 | va-segunda-via | va-segunda-via | 0.98 | não | acertou |
| P64 | va-contracheque | va-operadora | 0.99 | não | errou |
| P65 | ps-nqc3 | ps-operadora | 0.99 | não | errou |
| P66 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P67 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P68 | va-desconto-ausencia | va-desconto-ausencia | 0.99 | não | acertou |
| P69 | va-ferias | va-ferias | 1.00 | não | acertou |
| P70 | va-admissao-prazo | va-admissao-prazo | 0.99 | não | acertou |
| P71 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P72 | va-segunda-via | va-admissao-prazo | 1.00 | não | errou |
| P73 | va-desconto-ausencia | va-desconto-ausencia | 1.00 | não | acertou |
| P74 | va-ferias | va-ferias | 1.00 | não | acertou |
| P75 | ps-cen1 | ps-cen1 | 1.00 | não | acertou |
| P76 | va-desbloqueio | va-desbloqueio | 1.00 | não | acertou |
| P77 | va-admissao-prazo | va-admissao-prazo | 0.99 | não | acertou |
| P78 | va-segunda-via | va-segunda-via | 1.00 | não | acertou |
| P79 | va-modalidade | va-modalidade | 1.00 | não | acertou |
| P80 | va-disponibilizacao | va-disponibilizacao | 1.00 | não | acertou |
| P81 | va-admissao-valor | va-admissao-valor | 1.00 | não | acertou |
| P82 | sem certeza | va-operadora | 1.00 | não | errou |
| P83 | sem certeza | va-disponibilizacao | 0.98 | não | acertou |
| P84 | sem certeza | ps-esgo | 1.00 | não | errou |
| P85 | sem certeza | va-valor | 0.98 | não | acertou |
| P86 | sem certeza | va-admissao-prazo | 0.98 | não | errou |
| P87 | sem certeza | ps-sem-plano | 1.00 | não | acertou |
| P88 | va-operadora | va-operadora | 1.00 | não | acertou |
