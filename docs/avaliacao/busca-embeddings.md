# Avaliação da busca · embeddings

Gerado por `npm run avaliar:busca` (RETRIEVER=embeddings) em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
A busca é por embeddings (`Xenova/multilingual-e5-small`, LangChain `MemoryVectorStore`), comparada com a TF-IDF, com o filtro de perfil e a nova tentativa juntando a pergunta anterior, como no pipeline. Sem Claude.

## Decisão

**O padrão continua `RETRIEVER=tfidf`.** Os embeddings ficam disponíveis com `RETRIEVER=embeddings`.

Como os limiares foram escolhidos (pela distribuição do conjunto, não por pergunta):

| Grupo | 1º lugar: mínimo / mediana / máximo |
| --- | --- |
| Com resposta, acerto no 1º lugar | 0,86 / 0,90 / 0,96 |
| Com resposta, erro no 1º lugar | 0,87 / 0,90 / 0,94 |
| Sem resposta na base | 0,84 / 0,87 / 0,88 |

- `LIMIAR_GERADA_EMB = 0,89`: logo acima do maior valor das perguntas sem resposta (0,88), para elas continuarem indo para a camada 8. Com 0,85 (primeiro valor testado), só 1 de 9 ficava abaixo; com 0,87, 5 de 9.
- `LIMIAR_APROVADA_EMB = 0,95`: acima do maior valor de um 1º lugar errado (0,94), para a camada 6 não devolver resposta pronta de outro item.

Com esses limiares, as duas condições formais para trocar o padrão são atendidas: hit@3 sobe de 92,3% para 100% e as 9 perguntas sem resposta ficam abaixo do limiar. Mesmo assim, a troca **não** foi feita, porque:

1. **A escala dos embeddings não separa o que tem resposta do que não tem.** As três faixas da tabela se sobrepõem entre 0,86 e 0,88. Para manter as perguntas sem resposta abaixo do limiar, o corte em 0,89 manda para a camada 8 perguntas que têm resposta: só 53,8% chegam à esteira, contra 74,4% no TF-IDF.
2. **O acerto no 1º lugar piora** (66,7% contra 79,5%), principalmente em erros de digitação e gírias (3/8 contra 6/8). A camada 6 depende do 1º lugar.
3. **Os ganhos são reais, mas pontuais:** paráfrases sem palavras em comum (P06 "metade do mês", P09 "depositado") passam a acertar. O hit@3 de 100% mostra que o item certo quase sempre está entre os 3 primeiros, só que fora do 1º lugar.

Caminhos para uma próxima rodada, a avaliar com este mesmo conjunto:
- busca híbrida (combinar o score TF-IDF com o dos embeddings), que aproveita o melhor de cada um;
- indexar só perguntas e variações, sem a resposta aprovada, que hoje puxa itens parecidos no texto (ex.: `va-contracheque` aparece em 1º lugar em perguntas sobre desconto e uso do cartão);
- um modelo maior (`Xenova/multilingual-e5-base`) ou um reordenador (*reranker*) sobre os 3 primeiros.

Perguntas: 48 (39 com resposta na base, 9 sem resposta).

## Comparação lado a lado

| Métrica | tfidf | embeddings |
| --- | --- | --- |
| hit@1 (com resposta) | 31/39 (79.5%) | 26/39 (66.7%) |
| hit@3 (com resposta) | 36/39 (92.3%) | 39/39 (100.0%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 29/39 (74.4%) | 21/39 (53.8%) |
| Sem resposta abaixo do limiar de geração | 7/9 (77.8%) | 9/9 (100.0%) |

| Categoria | tfidf | embeddings |
| --- | --- | --- |
| direta | 5/5 | 5/5 |
| parafrase | 10/13 | 10/13 |
| digitacao-giria | 6/8 | 3/8 |
| caso-especifico | 6/8 | 5/8 |
| continuacao | 4/5 | 3/5 |
| sem-resposta | 7/9 | 9/9 |

| ID | Esperado | 1º lugar tfidf | 1º lugar embeddings | Mudou |
| --- | --- | --- | --- | --- |
| P06 | va-admissao-valor | va-disponibilizacao (0.35) | va-admissao-valor (0.89) | passou a acertar |
| P09 | va-disponibilizacao | va-operadora (0.17) | va-disponibilizacao (0.89) | passou a acertar |
| P10 | va-segunda-via | va-segunda-via (0.12) | va-desbloqueio (0.88) | passou a errar |
| P12 | va-ferias | va-ferias (0.28) | va-contracheque (0.88) | passou a errar |
| P21 | va-segunda-via | va-segunda-via (0.52) | va-desconto-ausencia (0.91) | passou a errar |
| P23 | va-desconto-ausencia | va-desconto-ausencia (0.74) | va-contracheque (0.92) | passou a errar |
| P25 | va-modalidade | va-modalidade (0.37) | va-contracheque (0.90) | passou a errar |
| P31 | ps-nqc3 | ps-nqc3 (0.43) | ps-operadora (0.87) | passou a errar |
| P38 | ps-operadora | ps-operadora (0.86) | va-operadora (0.94) | passou a errar |
| P44 | sem certeza | va-operadora (0.37) | ps-operadora (0.85) | passou a acertar |
| P48 | sem certeza | va-segunda-via (0.30) | va-segunda-via (0.87) | passou a acertar |

## Detalhes: embeddings

Limiares: aprovada 0.95, geração 0.89.

| Métrica | Resultado |
| --- | --- |
| hit@1 (com resposta) | 26/39 (66.7%) |
| hit@3 (com resposta) | 39/39 (100.0%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 21/39 (53.8%) |
| Sem resposta abaixo do limiar de geração | 9/9 (100.0%) |

### Por categoria

| Categoria | Perguntas | Acertos | Taxa |
| --- | --- | --- | --- |
| direta | 5 | 5 | 100.0% |
| parafrase | 13 | 10 | 76.9% |
| digitacao-giria | 8 | 3 | 37.5% |
| caso-especifico | 8 | 5 | 62.5% |
| continuacao | 5 | 3 | 60.0% |
| sem-resposta | 9 | 9 | 100.0% |

Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do limiar de geração nas sem resposta.

### Similaridade do 1º lugar

| Grupo | Perguntas | 1º lugar: mínimo / mediana / máximo |
| --- | --- | --- |
| Com resposta, acerto no 1º lugar | 26 | 0.86 / 0.91 / 0.96 |
| Com resposta, erro no 1º lugar | 13 | 0.87 / 0.90 / 0.94 |
| Sem resposta na base | 9 | 0.84 / 0.87 / 0.88 |

### Perguntas que erraram (13)

| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P07 | parafrase | bruno | meu convênio é qual? | ps-cen1 | ps-operadora (0.90) | ps-cen1 (0.88), va-operadora (0.86) | sim |
| P10 | parafrase | bruno | extraviei o cartão de benefício, como consigo outro? | va-segunda-via | va-desbloqueio (0.88) | va-segunda-via (0.88), va-admissao-prazo (0.87) | sim |
| P12 | parafrase | carla | durante o período de descanso anual continuo com o vale? | va-ferias | va-contracheque (0.88) | va-ferias (0.88), va-desconto-ausencia (0.86) | sim |
| P19 | digitacao-giria | bruno | qnto cai no vr | va-valor | va-operadora (0.88) | va-valor (0.87), va-disponibilizacao (0.86) | sim |
| P21 | digitacao-giria | bruno | perdi o cartao do tiket | va-segunda-via | va-desconto-ausencia (0.91) | va-segunda-via (0.91), va-desbloqueio (0.89) | sim |
| P22 | digitacao-giria | carla | qual o meu convenio medico | ps-nqc3 | ps-operadora (0.90) | ps-nqc3 (0.88), va-ferias (0.86) | sim |
| P23 | digitacao-giria | ana | falta desconta do vale ne | va-desconto-ausencia | va-contracheque (0.92) | va-desconto-ausencia (0.91), va-desbloqueio (0.89) | sim |
| P25 | digitacao-giria | bruno | da pra usar o va no mercadinho? | va-modalidade | va-contracheque (0.90) | va-modalidade (0.90), va-admissao-prazo (0.88) | sim |
| P30 | caso-especifico | ana | faltei 2 dias esse mês, quanto vão tirar do meu vale? | va-desconto-ausencia | va-valor (0.90) | va-desconto-ausencia (0.89), va-disponibilizacao (0.89) | sim |
| P31 | caso-especifico | carla | meu convênio médico é apartamento ou enfermaria e quanto desconta? | ps-nqc3 | ps-operadora (0.87) | ps-nqc3 (0.87), va-desconto-ausencia (0.87) | sim |
| P32 | caso-especifico | bruno | meu cartão ticket sumiu, o que eu faço e quanto custa? | va-segunda-via | va-desbloqueio (0.91) | va-segunda-via (0.89), va-operadora (0.88) | sim |
| P37 | continuacao | ana | e quanto custa isso? (anterior: perdi meu cartão do vale) | va-segunda-via | ps-esgo (0.91) | va-valor (0.90), va-segunda-via (0.89) | sim |
| P38 | continuacao | carla | e é de qual operadora? (anterior: qual meu plano de saúde?) | ps-operadora | va-operadora (0.94) | ps-operadora (0.93), va-valor (0.87) | sim |

### Todas as perguntas

| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |
| --- | --- | --- | --- | --- | --- |
| P01 | va-valor | va-valor | 0.96 | não | acertou |
| P02 | ps-esgo | ps-esgo | 0.96 | não | acertou |
| P03 | ps-nqc3 | ps-nqc3 | 0.96 | não | acertou |
| P04 | ps-sem-plano | ps-sem-plano | 0.94 | não | acertou |
| P05 | va-contracheque | va-contracheque | 0.96 | não | acertou |
| P06 | va-admissao-valor | va-admissao-valor | 0.89 | não | acertou |
| P07 | ps-cen1 | ps-operadora | 0.90 | não | errou |
| P08 | va-valor | va-valor | 0.92 | não | acertou |
| P09 | va-disponibilizacao | va-disponibilizacao | 0.89 | não | acertou |
| P10 | va-segunda-via | va-desbloqueio | 0.88 | não | errou |
| P11 | va-desconto-ausencia | va-desconto-ausencia | 0.89 | não | acertou |
| P12 | va-ferias | va-contracheque | 0.88 | não | errou |
| P13 | ps-operadora | ps-operadora | 0.88 | não | acertou |
| P14 | va-modalidade | va-modalidade | 0.87 | não | acertou |
| P15 | va-desbloqueio | va-desbloqueio | 0.90 | não | acertou |
| P16 | va-admissao-prazo | va-admissao-prazo | 0.90 | não | acertou |
| P17 | va-operadora | va-operadora | 0.86 | não | acertou |
| P18 | ps-nqc3 | ps-nqc3 | 0.88 | não | acertou |
| P19 | va-valor | va-operadora | 0.88 | não | errou |
| P20 | va-disponibilizacao | va-disponibilizacao | 0.89 | não | acertou |
| P21 | va-segunda-via | va-desconto-ausencia | 0.91 | não | errou |
| P22 | ps-nqc3 | ps-operadora | 0.90 | não | errou |
| P23 | va-desconto-ausencia | va-contracheque | 0.92 | não | errou |
| P24 | va-ferias | va-ferias | 0.91 | não | acertou |
| P25 | va-modalidade | va-contracheque | 0.90 | não | errou |
| P26 | va-desbloqueio | va-desbloqueio | 0.92 | não | acertou |
| P27 | va-admissao-valor | va-admissao-valor | 0.91 | não | acertou |
| P28 | va-admissao-valor | va-admissao-valor | 0.92 | não | acertou |
| P29 | va-admissao-valor | va-admissao-valor | 0.93 | não | acertou |
| P30 | va-desconto-ausencia | va-valor | 0.90 | não | errou |
| P31 | ps-nqc3 | ps-operadora | 0.87 | não | errou |
| P32 | va-segunda-via | va-desbloqueio | 0.91 | não | errou |
| P33 | va-ferias | va-ferias | 0.88 | não | acertou |
| P34 | va-modalidade | va-modalidade | 0.90 | não | acertou |
| P35 | va-admissao-valor | va-admissao-valor | 0.90 | não | acertou |
| P36 | va-admissao-valor | va-admissao-valor | 0.94 | sim | acertou |
| P37 | va-segunda-via | ps-esgo | 0.91 | não | errou |
| P38 | ps-operadora | va-operadora | 0.94 | não | errou |
| P39 | va-desconto-ausencia | va-desconto-ausencia | 0.91 | sim | acertou |
| P40 | sem certeza | va-segunda-via | 0.88 | não | acertou |
| P41 | sem certeza | va-desconto-ausencia | 0.84 | não | acertou |
| P42 | sem certeza | va-ferias | 0.88 | não | acertou |
| P43 | sem certeza | va-admissao-valor | 0.85 | não | acertou |
| P44 | sem certeza | ps-operadora | 0.85 | não | acertou |
| P45 | sem certeza | ps-esgo | 0.87 | não | acertou |
| P46 | sem certeza | va-admissao-valor | 0.87 | não | acertou |
| P47 | sem certeza | ps-operadora | 0.85 | não | acertou |
| P48 | sem certeza | va-segunda-via | 0.87 | não | acertou |
