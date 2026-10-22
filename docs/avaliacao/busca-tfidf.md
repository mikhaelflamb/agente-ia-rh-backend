# Avaliação da busca · linha de base (TF-IDF)

Gerado por `npm run avaliar:busca` em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
A busca é a atual (TF-IDF com cosseno, `src/esteira/busca.ts`), com o filtro de perfil e a nova tentativa juntando a pergunta anterior, como no pipeline. Sem rede e sem Claude.

## Resumo

Perguntas: 48 (39 com resposta na base, 9 sem resposta).
Limiares: LIMIAR_APROVADA 0.55, LIMIAR_GERADA 0.25.

| Métrica | Resultado |
| --- | --- |
| hit@1 (com resposta) | 31/39 (79.5%) |
| hit@3 (com resposta) | 36/39 (92.3%) |
| hit@1 e acima do LIMIAR_GERADA (item chega à esteira) | 29/39 (74.4%) |
| Sem resposta abaixo do LIMIAR_GERADA | 7/9 (77.8%) |

### Por categoria

| Categoria | Perguntas | Acertos | Taxa |
| --- | --- | --- | --- |
| direta | 5 | 5 | 100.0% |
| parafrase | 13 | 10 | 76.9% |
| digitacao-giria | 8 | 6 | 75.0% |
| caso-especifico | 8 | 6 | 75.0% |
| continuacao | 5 | 4 | 80.0% |
| sem-resposta | 9 | 7 | 77.8% |

Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do LIMIAR_GERADA nas sem resposta.

## Perguntas que erraram (10)

| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P06 | parafrase | bruno | comecei na metade do mês, o ticket vem completo? | va-admissao-valor | va-disponibilizacao (0.35) | va-admissao-valor (0.31), va-valor (0.21) | sim |
| P07 | parafrase | bruno | meu convênio é qual? | ps-cen1 | ps-operadora (0.68) | va-operadora (0.00), va-modalidade (0.00) | não |
| P09 | parafrase | carla | em que data o benefício de alimentação é depositado? | va-disponibilizacao | va-operadora (0.17) | va-valor (0.15), va-disponibilizacao (0.14) | sim |
| P19 | digitacao-giria | bruno | qnto cai no vr | va-valor | va-operadora (0.41) | va-valor (0.32), va-disponibilizacao (0.30) | sim |
| P22 | digitacao-giria | carla | qual o meu convenio medico | ps-nqc3 | ps-operadora (0.48) | va-operadora (0.00), va-modalidade (0.00) | não |
| P30 | caso-especifico | ana | faltei 2 dias esse mês, quanto vão tirar do meu vale? | va-desconto-ausencia | va-valor (0.30) | va-segunda-via (0.21), va-disponibilizacao (0.17) | não |
| P32 | caso-especifico | bruno | meu cartão ticket sumiu, o que eu faço e quanto custa? | va-segunda-via | ps-cen1 (0.40) | va-segunda-via (0.40), va-valor (0.31) | sim |
| P37 | continuacao | ana | e quanto custa isso? (anterior: perdi meu cartão do vale) | va-segunda-via | ps-esgo (0.80) | va-segunda-via (0.59), va-valor (0.32) | sim |
| P44 | sem-resposta | carla | a empresa tem seguro de vida? | sem certeza | va-operadora (0.37) | ps-operadora (0.36), va-modalidade (0.00) | n/a |
| P48 | sem-resposta | bruno | como peço reembolso do vale transporte intermunicipal? | sem certeza | va-segunda-via (0.30) | va-valor (0.09), va-operadora (0.07) | n/a |

## Todas as perguntas

| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |
| --- | --- | --- | --- | --- | --- |
| P01 | va-valor | va-valor | 1.00 | não | acertou |
| P02 | ps-esgo | ps-esgo | 1.00 | não | acertou |
| P03 | ps-nqc3 | ps-nqc3 | 1.00 | não | acertou |
| P04 | ps-sem-plano | ps-sem-plano | 1.00 | não | acertou |
| P05 | va-contracheque | va-contracheque | 1.00 | não | acertou |
| P06 | va-admissao-valor | va-disponibilizacao | 0.35 | não | errou |
| P07 | ps-cen1 | ps-operadora | 0.68 | não | errou |
| P08 | va-valor | va-valor | 0.47 | não | acertou |
| P09 | va-disponibilizacao | va-operadora | 0.17 | não | errou |
| P10 | va-segunda-via | va-segunda-via | 0.12 | não | acertou |
| P11 | va-desconto-ausencia | va-desconto-ausencia | 0.34 | não | acertou |
| P12 | va-ferias | va-ferias | 0.28 | não | acertou |
| P13 | ps-operadora | ps-operadora | 0.66 | não | acertou |
| P14 | va-modalidade | va-modalidade | 0.26 | não | acertou |
| P15 | va-desbloqueio | va-desbloqueio | 0.41 | não | acertou |
| P16 | va-admissao-prazo | va-admissao-prazo | 0.45 | não | acertou |
| P17 | va-operadora | va-operadora | 0.36 | não | acertou |
| P18 | ps-nqc3 | ps-nqc3 | 0.18 | não | acertou |
| P19 | va-valor | va-operadora | 0.41 | não | errou |
| P20 | va-disponibilizacao | va-disponibilizacao | 0.62 | não | acertou |
| P21 | va-segunda-via | va-segunda-via | 0.52 | não | acertou |
| P22 | ps-nqc3 | ps-operadora | 0.48 | não | errou |
| P23 | va-desconto-ausencia | va-desconto-ausencia | 0.74 | não | acertou |
| P24 | va-ferias | va-ferias | 0.74 | não | acertou |
| P25 | va-modalidade | va-modalidade | 0.37 | não | acertou |
| P26 | va-desbloqueio | va-desbloqueio | 0.51 | não | acertou |
| P27 | va-admissao-valor | va-admissao-valor | 0.40 | não | acertou |
| P28 | va-admissao-valor | va-admissao-valor | 0.66 | não | acertou |
| P29 | va-admissao-valor | va-admissao-valor | 0.76 | não | acertou |
| P30 | va-desconto-ausencia | va-valor | 0.30 | não | errou |
| P31 | ps-nqc3 | ps-nqc3 | 0.43 | não | acertou |
| P32 | va-segunda-via | ps-cen1 | 0.40 | não | errou |
| P33 | va-ferias | va-ferias | 0.56 | não | acertou |
| P34 | va-modalidade | va-modalidade | 0.41 | não | acertou |
| P35 | va-admissao-valor | va-admissao-valor | 0.52 | sim | acertou |
| P36 | va-admissao-valor | va-admissao-valor | 0.71 | sim | acertou |
| P37 | va-segunda-via | ps-esgo | 0.80 | não | errou |
| P38 | ps-operadora | ps-operadora | 0.86 | não | acertou |
| P39 | va-desconto-ausencia | va-desconto-ausencia | 0.45 | sim | acertou |
| P40 | sem certeza | va-valor | 0.12 | não | acertou |
| P41 | sem certeza | va-modalidade | 0.18 | não | acertou |
| P42 | sem certeza | va-ferias | 0.20 | não | acertou |
| P43 | sem certeza | va-operadora | 0.00 | não | acertou |
| P44 | sem certeza | va-operadora | 0.37 | não | errou |
| P45 | sem certeza | ps-esgo | 0.18 | não | acertou |
| P46 | sem certeza | va-admissao-prazo | 0.25 | não | acertou |
| P47 | sem certeza | ps-sem-plano | 0.00 | não | acertou |
| P48 | sem certeza | va-segunda-via | 0.30 | não | errou |
