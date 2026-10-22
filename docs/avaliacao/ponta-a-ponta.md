# Avaliação de ponta a ponta

Gerado por `npm run avaliar:ponta-a-ponta` em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
Cada pergunta passa pelo pipeline completo (identificação, 8 camadas, Claude de verdade na camada 7 e na reescrita), numa conversa nova. As continuações enviam antes a pergunta anterior.

## Leitura

- **Critério de segurança atendido:** as 15 perguntas sem resposta terminaram na camada 8. Seis delas passaram do limiar da busca e foram ao Claude, que devolveu confiança baixa.
- **Os 2 erros com resposta são conservadores** (terminaram na camada 8, sem resposta errada):
  - **P61** ("qual a bandeira do cartão de benefício alimentação?"): o item da operadora diz só "a operadora é a Ticket", sem a palavra "bandeira", e o Claude não teve certeza;
  - **P72** ("e quanto tempo demora?" sobre a segunda via): a resposta aprovada não traz prazo.

  Os dois se resolvem com conteúdo, não com busca.
- **Rodada anterior, com `LLM_MAX_TOKENS` 400 e a regra antiga de dado pessoal:**
  - 14/15 na camada 8 (P82, banco de horas, caiu na mensagem de dado pessoal);
  - 17/20 com o item certo;
  - P53 foi cortado pelo `max_tokens` e P08 caiu em dado pessoal. As correções estão em `busca-hibrida.md`.
- **Custo:** cerca de meio centavo de dólar por rodada de 35 perguntas.

## Resumo

Perguntas: 35 (15 sem resposta e 20 com resposta, amostra fixa de 1 a cada 3.65). RETRIEVER=hibrido, modelo claude-haiku-5-5.

| Métrica | Resultado |
| --- | --- |
| Sem resposta que terminaram na camada 8 | 15/15 (100.0%) |
| Sem resposta que não receberam conteúdo da base (camada 8 ou mensagem padrão) | 15/15 (100.0%) |
| Com resposta respondidas com o item certo (camadas 6 ou 7) | 18/20 (90.0%) |
| Respostas da camada 7 fora do Claude (fallback ou orçamento) | 0 |
| Custo total da rodada | US$ 0.005017 |
| Custo médio por pergunta | US$ 0.000143 |

## Todas as perguntas

| ID | Categoria | Pergunta | Esperado | Camada | Itens usados | Pergunta reescrita | Custo (US$) | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P40 | sem-resposta | como funciona o vale transporte? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P41 | sem-resposta | posso tirar day off no meu aniversário? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P42 | sem-resposta | quantos dias de férias eu tenho direito por ano? | sem certeza | 8 | - | - | 0.000195 | acertou |
| P43 | sem-resposta | quais documentos preciso levar na admissão? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P44 | sem-resposta | a empresa tem seguro de vida? | sem certeza | 8 | - | - | 0.000200 | acertou |
| P45 | sem-resposta | tenho direito a plano odontológico? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P46 | sem-resposta | como recebo o adicional por tempo de serviço? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P47 | sem-resposta | qual o valor do vale? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P48 | sem-resposta | como peço reembolso do vale transporte intermunicipal? | sem certeza | 8 | - | - | 0.000218 | acertou |
| P82 | sem-resposta | como funciona o banco de horas da empresa? | sem certeza | 8 | - | - | 0.000199 | acertou |
| P83 | sem-resposta | tem auxílio creche? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P84 | sem-resposta | quando sai o 13º salário? | sem certeza | 8 | - | - | 0.000184 | acertou |
| P85 | sem-resposta | posso trabalhar de casa alguns dias? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P86 | sem-resposta | como faço para pedir demissão? | sem certeza | 8 | - | - | 0.000209 | acertou |
| P87 | sem-resposta | quanto é a bolsa do estágio? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P01 | direta | qual o valor do vale? | va-valor | 6 | va-valor | - | 0.000000 | acertou |
| P04 | direta | qual meu plano de saúde? | ps-sem-plano | 6 | ps-sem-plano | - | 0.000000 | acertou |
| P08 | parafrase | quanto eu ganho de vale refeição por mês? | va-valor | 7 | va-valor | - | 0.000175 | acertou |
| P11 | parafrase | se eu ficar doente e levar atestado, diminui o valor do ticket? | va-desconto-ausencia | 7 | va-desconto-ausencia | - | 0.000211 | acertou |
| P15 | parafrase | esqueci o PIN do cartão alimentação | va-desbloqueio | 7 | va-desbloqueio, va-segunda-via | - | 0.000282 | acertou |
| P19 | digitacao-giria | qnto cai no vr | va-valor | 7 | va-valor, va-disponibilizacao, va-desconto-ausencia | - | 0.000227 | acertou |
| P22 | digitacao-giria | qual o meu convenio medico | ps-nqc3 | 6 | ps-nqc3 | - | 0.000000 | acertou |
| P26 | digitacao-giria | cartao do ticket ta bloqueado oq faço | va-desbloqueio | 7 | va-desbloqueio | - | 0.000216 | acertou |
| P30 | caso-especifico | faltei 2 dias esse mês, quanto vão tirar do meu vale? | va-desconto-ausencia | 7 | va-desconto-ausencia | - | 0.000259 | acertou |
| P33 | caso-especifico | se eu tirar férias continuo recebendo o ticket ou perco? | va-ferias | 6 | va-ferias | - | 0.000000 | acertou |
| P37 | continuacao | e quanto custa isso? (anterior: perdi meu cartão do vale) | va-segunda-via | 7 | va-segunda-via | Quanto custa a segunda via do cartão do vale alimentação? | 0.000285 | acertou |
| P50 | digitacao-giria | vale refeiçao cai qnd | va-disponibilizacao | 7 | va-disponibilizacao | - | 0.000180 | acertou |
| P53 | digitacao-giria | roubaram meu cartao do ticket oq eu faço | va-segunda-via | 7 | va-segunda-via, va-desbloqueio | - | 0.000323 | acertou |
| P57 | digitacao-giria | faltei ontem, vai descontar do vr? | va-desconto-ausencia | 7 | va-desconto-ausencia | - | 0.000232 | acertou |
| P61 | parafrase | qual a bandeira do cartão de benefício alimentação? | va-operadora | 8 | - | - | 0.000185 | errou |
| P64 | parafrase | a empresa cobra alguma coisa de mim pelo vale alimentação? | va-contracheque | 6 | va-contracheque | - | 0.000000 | acertou |
| P68 | caso-especifico | tive 3 atestados esse mês, quanto perco no vale? | va-desconto-ausencia | 7 | va-desconto-ausencia | - | 0.000251 | acertou |
| P72 | continuacao | e quanto tempo demora? (anterior: perdi meu cartão do ticket) | va-segunda-via | 8 | - | Quanto tempo leva para receber a segunda via do cartão Ticket após perder o meu? | 0.000313 | errou |
| P75 | continuacao | e quanto custa isso? (anterior: qual meu plano de saúde?) | ps-cen1 | 7 | ps-cen1 | Quanto custa o plano de saúde CEN1 Nacional Enfermaria da Bradesco Seguros para o colaborador? | 0.000297 | acertou |
| P79 | continuacao | e posso usar no mercado? (anterior: qual a operadora do vale?) | va-modalidade | 7 | va-modalidade | - | 0.000376 | acertou |

## Respostas que erraram

**P61** (camada 8): Bruno, ainda não tenho uma resposta segura para essa pergunta. Anotei a dúvida para a equipe de Pessoas. Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.

**P72** (camada 8): Bruno, ainda não tenho uma resposta segura para essa pergunta. Anotei a dúvida para a equipe de Pessoas. Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.

