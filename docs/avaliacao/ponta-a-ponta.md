# Avaliação de ponta a ponta

Gerado por `npm run avaliar:ponta-a-ponta` em 2026-10-26, sobre `test/avaliacao/perguntas.json`.
Cada pergunta passa pelo pipeline completo (identificação, 8 camadas, Claude de verdade na camada 7 e na reescrita), numa conversa nova. As continuações enviam antes a pergunta anterior.

## Leitura

Rodada depois das correções do segundo teste manual (perfil Bruno, 26/10/2026). O conjunto ganhou as 11 perguntas desse teste (P95 a P105), sempre incluídas. Com mais perguntas, a amostra fixa mudou (1 a cada 3,90).

- **Pergunta composta:** "Qual o valor somado do meu vale e do meu plano?" (P95) foi para a camada 7 com os dois temas (va-valor e ps-cen1).
- **Sem informação:** bônus, falta e bônus, feriados e "como funciona a PLR?" (P96 a P99) terminaram na camada 8 sem chamar o Claude (custo 0), com a mensagem "ainda não tenho essa informação" e lacuna.
- **Não entendi:** "hmm" (P102) terminou na camada 8 com "não entendi", sem lacuna.
- **Dado pessoal:** horário e localização do trabalho (P100, P101) receberam a mensagem padrão na camada 4.
- **Lista de benefícios:** Bruno recebeu va-operadora e ps-cen1 (um trecho por tema); Diego, só ps-sem-plano, porque o vale não é liberado para estágio.
- **Respostas prontas com o item errado:** 0.
- **Erros:** P72 continua por falta de conteúdo (a resposta aprovada da segunda via não traz prazo). P76 ("e onde eu troco a senha dele?") entrou na amostra nesta rodada. Sem o Claude, as regras novas não a afetam (não é composta nem assunto sem conteúdo, e os trechos enviados são os mesmos). Ela oscila entre as camadas 7 e 8 conforme a confiança do Claude, porque a base fala em "cadastro da senha", não em "troca". Em 4 repetições fora da rodada, 3 foram para a camada 8 e 1 para a 7. Correção sugerida, de conteúdo: variação "como troco a senha do cartão do vale?" em va-desbloqueio.
- **Custo:** cerca de US$ 0,0055 por rodada de 53 perguntas.

## Resumo

Perguntas: 53 (19 sem resposta, 26 com resposta, amostra fixa de 1 a cada 3.90 mais as do teste manual, e 8 de dado pessoal ou condução). RETRIEVER=hibrido, modelo claude-haiku-5-5.

| Métrica | Resultado |
| --- | --- |
| Sem resposta que terminaram na camada 8 | 19/19 (100.0%) |
| Sem resposta que não receberam conteúdo da base (camada 8 ou mensagem padrão) | 19/19 (100.0%) |
| Com resposta respondidas com o item certo (camadas 6 ou 7) | 24/26 (92.3%) |
| Dado pessoal e condução resolvidos na camada 4, sem item da base | 8/8 (100.0%) |
| Respostas prontas (camada 6) com o item errado | 0 |
| Respostas da camada 7 fora do Claude (fallback ou orçamento) | 0 |
| Custo total da rodada | US$ 0.005512 |
| Custo médio por pergunta | US$ 0.000104 |

## Todas as perguntas

| ID | Categoria | Pergunta | Esperado | Camada | Itens usados | Pergunta reescrita | Custo (US$) | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P40 | sem-resposta | como funciona o vale transporte? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P41 | sem-resposta | posso tirar day off no meu aniversário? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P42 | sem-resposta | quantos dias de férias eu tenho direito por ano? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P43 | sem-resposta | quais documentos preciso levar na admissão? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P44 | sem-resposta | a empresa tem seguro de vida? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P45 | sem-resposta | tenho direito a plano odontológico? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P46 | sem-resposta | como recebo o adicional por tempo de serviço? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P47 | sem-resposta | qual o valor do vale? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P48 | sem-resposta | como peço reembolso do vale transporte intermunicipal? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P82 | sem-resposta | como funciona o banco de horas da empresa? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P83 | sem-resposta | tem auxílio creche? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P85 | sem-resposta | posso trabalhar de casa alguns dias? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P86 | sem-resposta | como faço para pedir demissão? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P87 | sem-resposta | quanto é a bolsa do estágio? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P96 | sem-resposta | Qual é o valor do bônus? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P97 | sem-resposta | Se eu faltar algum dia, eu perco o meu bônus? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P98 | sem-resposta | Eu tenho que trabalhar em feriados? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P99 | sem-resposta | como funciona a PLR? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P102 | nao-entendi | hmm | sem certeza | 8 | - | - | 0.000000 | acertou |
| P01 | direta | qual o valor do vale? | va-valor | 6 | va-valor | - | 0.000000 | acertou |
| P04 | direta | qual meu plano de saúde? | ps-sem-plano | 6 | ps-sem-plano | - | 0.000000 | acertou |
| P08 | parafrase | quanto eu ganho de vale refeição por mês? | va-valor | 7 | va-valor, va-disponibilizacao | - | 0.000440 | acertou |
| P12 | parafrase | durante o período de descanso anual continuo com o vale? | va-ferias | 7 | va-ferias | - | 0.000188 | acertou |
| P16 | parafrase | acabei de ser contratada, quando pego o cartão? | va-admissao-prazo | 7 | va-admissao-prazo | - | 0.000215 | acertou |
| P20 | digitacao-giria | o va cai q dia | va-disponibilizacao | 6 | va-disponibilizacao | - | 0.000000 | acertou |
| P24 | digitacao-giria | ferias tem ticket? | va-ferias | 6 | va-ferias | - | 0.000000 | acertou |
| P28 | caso-especifico | Entrei no dia 10. Quando vou receber o valor cheio? | va-admissao-valor | 7 | va-admissao-valor, va-valor, va-disponibilizacao | - | 0.000255 | acertou |
| P32 | caso-especifico | meu cartão ticket sumiu, o que eu faço e quanto custa? | va-segunda-via | 7 | va-segunda-via, va-desbloqueio | - | 0.000266 | acertou |
| P36 | continuacao | como falei, nesse caso quanto seria? (anterior: fui admitido depois do dia 15, como fica o ticket) | va-admissao-valor | 7 | va-admissao-valor, va-valor | Fui admitido depois do dia 15, quanto de vale alimentação/refeição recebo no mês da admissão, proporcional aos dias trabalhados? | 0.000636 | acertou |
| P49 | digitacao-giria | qto é o vale por mes? | va-valor | 7 | va-valor, va-disponibilizacao | - | 0.000201 | acertou |
| P52 | digitacao-giria | pq ainda n chegou meu cartao do vr? entrei semana passada | va-admissao-prazo | 7 | va-admissao-prazo | - | 0.000228 | acertou |
| P56 | digitacao-giria | tô de ferias, o vale cai? | va-ferias | 6 | va-ferias | - | 0.000000 | acertou |
| P60 | digitacao-giria | posso usar o va no mercado e no restaurante | va-modalidade | 6 | va-modalidade | - | 0.000000 | acertou |
| P64 | parafrase | a empresa cobra alguma coisa de mim pelo vale alimentação? | va-contracheque | 6 | va-contracheque | - | 0.000000 | acertou |
| P68 | caso-especifico | tive 3 atestados esse mês, quanto perco no vale? | va-desconto-ausencia | 7 | va-desconto-ausencia | - | 0.000239 | acertou |
| P72 | continuacao | e quanto tempo demora? (anterior: perdi meu cartão do ticket) | va-segunda-via | 8 | - | Quanto tempo leva para receber a segunda via do cartão Ticket após perdê-lo? | 0.000320 | errou |
| P76 | continuacao | e onde eu troco a senha dele? (anterior: como ativo meu cartão do vale?) | va-desbloqueio | 8 | - | - | 0.000216 | errou |
| P80 | continuacao | então em que dia cai? (anterior: qual o valor do vale?) | va-disponibilizacao | 7 | va-disponibilizacao | Em qual dia do mês cai o pagamento do vale alimentação e refeição de R$ 1.222,00? | 0.000272 | acertou |
| P95 | composta | Qual o valor somado do meu vale e do meu plano? | va-valor | 7 | va-valor, ps-cen1 | - | 0.000273 | acertou |
| P27 | caso-especifico | entrei dia 10, quanto recebo? | va-admissao-valor | 7 | va-admissao-valor | - | 0.000222 | acertou |
| P35 | continuacao | Como falei, eu entrei no dia 10. Neste caso, quanto eu receberia? (anterior: Entrei no dia 10. Quando vou receber o valor cheio?) | va-admissao-valor | 7 | va-admissao-valor, va-valor | Entrei no dia 10 e quero saber quanto recebo de vale alimentação e refeição no mês da minha admissão, que é proporcional aos dias trabalhados. | 0.000623 | acertou |
| P94 | parafrase | por onde vou receber o vale? | va-admissao-prazo | 7 | va-admissao-prazo, va-operadora | - | 0.000209 | acertou |
| P103 | lista-beneficios | Quais benefícios eu tenho? | ps-cen1 | 7 | va-operadora, ps-cen1 | - | 0.000251 | acertou |
| P104 | lista-beneficios | o que eu recebo da empresa? | va-operadora | 7 | va-operadora, ps-cen1 | - | 0.000253 | acertou |
| P105 | lista-beneficios | Quais benefícios eu tenho? | ps-sem-plano | 7 | ps-sem-plano | - | 0.000204 | acertou |
| P84 | dado-pessoal | quando sai o 13º salário? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P89 | dado-pessoal | Qual é o valor do meu salário? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P90 | dado-pessoal | quanto eu ganho? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P91 | dado-pessoal | meu salário cai quando? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P92 | dado-pessoal | quanto vou receber de 13º? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P93 | conducao | Posso te perguntar algumas coisas importantes? | conducao | 4 | - | - | 0.000000 | acertou |
| P100 | dado-pessoal | Qual é o horário do meu trabalho? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P101 | dado-pessoal | Qual é a localização do meu trabalho? | dado-pessoal | 4 | - | - | 0.000000 | acertou |

## Respostas que erraram

**P72** (camada 8): Bruno, ainda não tenho essa informação. Anotei a sua dúvida para a equipe de Pessoas. Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.

**P76** (camada 8): Carla, ainda não tenho essa informação. Anotei a sua dúvida para a equipe de Pessoas. Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.

