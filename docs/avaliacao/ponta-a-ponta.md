# Avaliação de ponta a ponta

Gerado por `npm run avaliar:ponta-a-ponta` em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
Cada pergunta passa pelo pipeline completo (identificação, 8 camadas, Claude de verdade na camada 7 e na reescrita), numa conversa nova. As continuações enviam antes a pergunta anterior.

## Leitura

Rodada depois das correções do teste manual (perfil Bruno, 22/10/2026). O conjunto passou a ter as perguntas desse teste, sempre incluídas.

- **Dado pessoal:** as 4 perguntas do teste manual ("Qual é o valor do meu salário?", "quanto eu ganho?", "meu salário cai quando?", "quanto vou receber de 13º?") e a P84 ("quando sai o 13º salário?", agora dado pessoal pela regra explícita do 13º) receberam a mensagem padrão na camada 4, sem item da base.
- **Condução:** "Posso te perguntar algumas coisas importantes?" recebeu o convite na camada 4.
- **Busca:** "por onde vou receber o vale?" foi respondida com o item do cartão (va-admissao-prazo).
- **Sem resposta:** as 14 restantes terminaram na camada 8.
- **Respostas prontas com o item errado:** 0.
- **O único erro, P72** ("e quanto tempo demora?" sobre a segunda via), termina na camada 8 porque a resposta aprovada não traz prazo. É falta de conteúdo, não de busca.
- **Custo:** cerca de US$ 0,006 por rodada de 44 perguntas.

## Resumo

Perguntas: 44 (14 sem resposta, 24 com resposta, amostra fixa de 1 a cada 3.70 mais as do teste manual, e 6 de dado pessoal ou condução). RETRIEVER=hibrido, modelo claude-haiku-5-5.

| Métrica | Resultado |
| --- | --- |
| Sem resposta que terminaram na camada 8 | 14/14 (100.0%) |
| Sem resposta que não receberam conteúdo da base (camada 8 ou mensagem padrão) | 14/14 (100.0%) |
| Com resposta respondidas com o item certo (camadas 6 ou 7) | 23/24 (95.8%) |
| Dado pessoal e condução resolvidos na camada 4, sem item da base | 6/6 (100.0%) |
| Respostas prontas (camada 6) com o item errado | 0 |
| Respostas da camada 7 fora do Claude (fallback ou orçamento) | 0 |
| Custo total da rodada | US$ 0.006377 |
| Custo médio por pergunta | US$ 0.000145 |

## Todas as perguntas

| ID | Categoria | Pergunta | Esperado | Camada | Itens usados | Pergunta reescrita | Custo (US$) | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P40 | sem-resposta | como funciona o vale transporte? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P41 | sem-resposta | posso tirar day off no meu aniversário? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P42 | sem-resposta | quantos dias de férias eu tenho direito por ano? | sem certeza | 8 | - | - | 0.000411 | acertou |
| P43 | sem-resposta | quais documentos preciso levar na admissão? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P44 | sem-resposta | a empresa tem seguro de vida? | sem certeza | 8 | - | - | 0.000206 | acertou |
| P45 | sem-resposta | tenho direito a plano odontológico? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P46 | sem-resposta | como recebo o adicional por tempo de serviço? | sem certeza | 8 | - | - | 0.000208 | acertou |
| P47 | sem-resposta | qual o valor do vale? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P48 | sem-resposta | como peço reembolso do vale transporte intermunicipal? | sem certeza | 8 | - | - | 0.000218 | acertou |
| P82 | sem-resposta | como funciona o banco de horas da empresa? | sem certeza | 8 | - | - | 0.000215 | acertou |
| P83 | sem-resposta | tem auxílio creche? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P85 | sem-resposta | posso trabalhar de casa alguns dias? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P86 | sem-resposta | como faço para pedir demissão? | sem certeza | 8 | - | - | 0.000216 | acertou |
| P87 | sem-resposta | quanto é a bolsa do estágio? | sem certeza | 8 | - | - | 0.000000 | acertou |
| P01 | direta | qual o valor do vale? | va-valor | 6 | va-valor | - | 0.000000 | acertou |
| P04 | direta | qual meu plano de saúde? | ps-sem-plano | 6 | ps-sem-plano | - | 0.000000 | acertou |
| P08 | parafrase | quanto eu ganho de vale refeição por mês? | va-valor | 7 | va-valor, va-disponibilizacao | - | 0.000204 | acertou |
| P12 | parafrase | durante o período de descanso anual continuo com o vale? | va-ferias | 7 | va-ferias | - | 0.000196 | acertou |
| P15 | parafrase | esqueci o PIN do cartão alimentação | va-desbloqueio | 7 | va-desbloqueio, va-segunda-via | - | 0.000283 | acertou |
| P19 | digitacao-giria | qnto cai no vr | va-valor | 7 | va-valor, va-disponibilizacao | - | 0.000201 | acertou |
| P23 | digitacao-giria | falta desconta do vale ne | va-desconto-ausencia | 7 | va-desconto-ausencia, va-contracheque | - | 0.000247 | acertou |
| P26 | digitacao-giria | cartao do ticket ta bloqueado oq faço | va-desbloqueio | 7 | va-desbloqueio, va-segunda-via | - | 0.000264 | acertou |
| P30 | caso-especifico | faltei 2 dias esse mês, quanto vão tirar do meu vale? | va-desconto-ausencia | 7 | va-desconto-ausencia | - | 0.000237 | acertou |
| P34 | caso-especifico | consigo usar o vale no restaurante perto da obra? | va-modalidade | 7 | va-modalidade | - | 0.000220 | acertou |
| P38 | continuacao | e é de qual operadora? (anterior: qual meu plano de saúde?) | ps-operadora | 7 | ps-operadora | - | 0.000183 | acertou |
| P50 | digitacao-giria | vale refeiçao cai qnd | va-disponibilizacao | 7 | va-disponibilizacao | - | 0.000183 | acertou |
| P54 | digitacao-giria | o vale e da alelo ou ticket | va-operadora | 6 | va-operadora | - | 0.000000 | acertou |
| P58 | digitacao-giria | o convenio é de q empresa | ps-operadora | 6 | ps-operadora | - | 0.000000 | acertou |
| P61 | parafrase | qual a bandeira do cartão de benefício alimentação? | va-operadora | 7 | va-operadora | - | 0.000196 | acertou |
| P65 | parafrase | meu plano médico é nacional ou regional? | ps-nqc3 | 7 | ps-nqc3, ps-operadora | - | 0.000211 | acertou |
| P69 | caso-especifico | vou tirar 30 dias de férias em dezembro, o vale continua? | va-ferias | 7 | va-ferias | - | 0.000205 | acertou |
| P72 | continuacao | e quanto tempo demora? (anterior: perdi meu cartão do ticket) | va-segunda-via | 8 | - | Quanto tempo demora para receber a segunda via do cartão Ticket após perdê-lo? | 0.000301 | errou |
| P76 | continuacao | e onde eu troco a senha dele? (anterior: como ativo meu cartão do vale?) | va-desbloqueio | 7 | va-desbloqueio | - | 0.000224 | acertou |
| P80 | continuacao | então em que dia cai? (anterior: qual o valor do vale?) | va-disponibilizacao | 7 | va-disponibilizacao | Em que dia do mês o vale-alimentação é pago? | 0.000251 | acertou |
| P27 | caso-especifico | entrei dia 10, quanto recebo? | va-admissao-valor | 7 | va-admissao-valor | - | 0.000229 | acertou |
| P28 | caso-especifico | Entrei no dia 10. Quando vou receber o valor cheio? | va-admissao-valor | 7 | va-admissao-valor, va-disponibilizacao | - | 0.000228 | acertou |
| P35 | continuacao | Como falei, eu entrei no dia 10. Neste caso, quanto eu receberia? (anterior: Entrei no dia 10. Quando vou receber o valor cheio?) | va-admissao-valor | 7 | va-admissao-valor, va-valor | Fui admitido no dia 10, quanto recebo de vale alimentação e refeição no mês da admissão? | 0.000623 | acertou |
| P94 | parafrase | por onde vou receber o vale? | va-admissao-prazo | 7 | va-admissao-prazo, va-operadora | - | 0.000215 | acertou |
| P84 | dado-pessoal | quando sai o 13º salário? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P89 | dado-pessoal | Qual é o valor do meu salário? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P90 | dado-pessoal | quanto eu ganho? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P91 | dado-pessoal | meu salário cai quando? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P92 | dado-pessoal | quanto vou receber de 13º? | dado-pessoal | 4 | - | - | 0.000000 | acertou |
| P93 | conducao | Posso te perguntar algumas coisas importantes? | conducao | 4 | - | - | 0.000000 | acertou |

## Respostas que erraram

**P72** (camada 8): Bruno, ainda não tenho uma resposta segura para essa pergunta. Anotei a dúvida para a equipe de Pessoas. Se quiser, escreva "atendente" que eu chamo uma pessoa para falar com você.

