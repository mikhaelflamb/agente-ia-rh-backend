# Avaliação da busca · reescrita da pergunta

Gerado por `npm run avaliar:busca` (RETRIEVER=tfidf, --reescrita, --categoria continuacao) em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
Nas continuações, a busca (tfidf) usa a pergunta reescrita pelo Claude (`claude-haiku-5-5`, LangChain), comparada com a concatenação da pergunta anterior, com o filtro de perfil, como no pipeline.

## Conclusão

A concatenação é o resultado anterior (`busca-tfidf.md`: P35 a P39, 4 de 5 no 1º lugar). A reescrita depende do Claude, que varia de uma execução para outra: o `claude-haiku-5-5` não aceita `temperature` ("temperature is deprecated for this model"), então não dá para fixar temperatura 0. Por isso a avaliação foi repetida.

| Execução | Prompt de reescrita | hit@1 concatenação | hit@1 reescrita | P37 (o caso real) |
| --- | --- | --- | --- | --- |
| 1 | inicial | 4/5 | 4/5 | acertou |
| 2 | inicial | 4/5 | 5/5 | acertou |
| 3 | inicial | 4/5 | 3/5 | acertou |
| 4 | ajustado | 4/5 | 5/5 | acertou |
| 5 | ajustado | 4/5 | 4/5 | acertou |
| 6 | ajustado | 4/5 | 3/5 | acertou |
| 7 (relatório abaixo) | ajustado | 4/5 | 4/5 | acertou |

- **Ganho consistente:** P37 ("e quanto custa isso?" depois de "perdi meu cartão do vale") acertou em todas as execuções. Sem reescrita, a busca lexical põe um plano de saúde em 1º lugar com 0,80, e a concatenação nem chega a ser tentada.
- **Variação:** P35 e P39 às vezes erram, porque a pergunta reescrita troca as palavras do colaborador por outras ("valor cheio do benefício", "também é descontado") e a busca TF-IDF, que compara palavras, vai para outro item.
- **Ajustes feitos pelo conjunto, não por pergunta:**
  - reescrita que não alcança o limiar de geração não substitui a busca (a esteira segue o caminho sem reescrita);
  - o prompt passou a pedir para não copiar valores e detalhes da resposta do assistente, que puxavam outros itens ("compra mensal por volta do dia 15", "R$ 47,00").
- **Na média, hit@1 igual ao da concatenação (4 de 5),** com custo de cerca de US$ 0,00005 por reescrita.
- A reescrita fica ligada (com chave), porque resolve o tipo de continuação que a concatenação não alcança (busca direta com score alto no item errado). A camada 7 também recebe a pergunta reescrita junto com a original.

Próximos passos sugeridos, a medir com este conjunto ampliado (5 continuações é pouco para separar ganho de ruído):
- combinar os rankings da pergunta reescrita e da concatenação, em vez de escolher um deles;
- mais perguntas de continuação no conjunto de avaliação;
- reavaliar com `RETRIEVER=embeddings`, menos sensível à troca de palavras.

Perguntas: 5 (categoria continuacao). Busca: tfidf. Custo das reescritas: US$ 0.000267.

## Comparação lado a lado

| Métrica | concatenação | reescrita (Claude) |
| --- | --- | --- |
| hit@1 (com resposta) | 4/5 (80.0%) | 4/5 (80.0%) |
| hit@3 (com resposta) | 5/5 (100.0%) | 5/5 (100.0%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 4/5 (80.0%) | 4/5 (80.0%) |
| Sem resposta abaixo do limiar de geração | 0/0 (-) | 0/0 (-) |

| Categoria | concatenação | reescrita (Claude) |
| --- | --- | --- |
| continuacao | 4/5 | 4/5 |

| ID | Esperado | 1º lugar concatenação | 1º lugar reescrita (Claude) | Mudou |
| --- | --- | --- | --- | --- |
| P37 | va-segunda-via | ps-esgo (0.80) | va-segunda-via (0.80) | passou a acertar |
| P39 | va-desconto-ausencia | va-desconto-ausencia (0.45) | va-contracheque (0.38) | passou a errar |

### Perguntas reescritas

| ID | Mensagem | Anterior | Pergunta reescrita | 1º lugar | Resultado |
| --- | --- | --- | --- | --- | --- |
| P35 | Como falei, eu entrei no dia 10. Neste caso, quanto eu receberia? | Entrei no dia 10. Quando vou receber o valor cheio? | Entrei no dia 10, quando recebo o valor cheio de vale alimentação? | va-admissao-valor (0.50) | acertou |
| P36 | como falei, nesse caso quanto seria? | fui admitido depois do dia 15, como fica o ticket | Fui admitido depois do dia 15, quanto recebo de ticket alimentação no primeiro mês? | va-admissao-valor (0.70) | acertou |
| P37 | e quanto custa isso? | perdi meu cartão do vale | Quanto custa a segunda via do cartão do vale alimentação? | va-segunda-via (0.80) | acertou |
| P38 | e é de qual operadora? | qual meu plano de saúde? | (não reescrita) | ps-operadora (0.86) | acertou |
| P39 | e se for meio período? | atestado desconta do vale? | Se eu apresentar atestado de meio período, o vale alimentação também é descontado? | va-contracheque (0.38) | errou |

## Detalhes: reescrita (Claude)

Limiares: aprovada 0.55, geração 0.25.

| Métrica | Resultado |
| --- | --- |
| hit@1 (com resposta) | 4/5 (80.0%) |
| hit@3 (com resposta) | 5/5 (100.0%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 4/5 (80.0%) |
| Sem resposta abaixo do limiar de geração | 0/0 (-) |

### Por categoria

| Categoria | Perguntas | Acertos | Taxa |
| --- | --- | --- | --- |
| continuacao | 5 | 4 | 80.0% |

Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do limiar de geração nas sem resposta.

### Similaridade do 1º lugar

| Grupo | Perguntas | 1º lugar: mínimo / mediana / máximo |
| --- | --- | --- |
| Com resposta, acerto no 1º lugar | 4 | 0.50 / 0.80 / 0.86 |
| Com resposta, erro no 1º lugar | 1 | 0.38 / 0.38 / 0.38 |
| Sem resposta na base | 0 | - |

### Perguntas que erraram (1)

| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P39 | continuacao | ana | e se for meio período? (anterior: atestado desconta do vale?) | va-desconto-ausencia | va-contracheque (0.38) | va-desconto-ausencia (0.32), va-operadora (0.19) | sim |

### Todas as perguntas

| ID | Esperado | 1º lugar | Similaridade | Usou anterior | Resultado |
| --- | --- | --- | --- | --- | --- |
| P35 | va-admissao-valor | va-admissao-valor | 0.50 | sim | acertou |
| P36 | va-admissao-valor | va-admissao-valor | 0.70 | sim | acertou |
| P37 | va-segunda-via | va-segunda-via | 0.80 | sim | acertou |
| P38 | ps-operadora | ps-operadora | 0.86 | não | acertou |
| P39 | va-desconto-ausencia | va-contracheque | 0.38 | sim | errou |
