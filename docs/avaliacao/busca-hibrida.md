# Avaliação da busca · híbrida

Gerado por `npm run avaliar:busca` (RETRIEVER=hibrido) em 2026-10-22, sobre `test/avaliacao/perguntas.json`.
A busca é a híbrida (TF-IDF + embeddings `Xenova/multilingual-e5-small` por Reciprocal Rank Fusion), comparada com os dois modos, com o filtro de perfil, como no pipeline. Sem Claude.

## Decisão (rodada final, antes do piloto)

**O padrão passou a ser `RETRIEVER=hibrido`.** A busca está congelada até o piloto; melhorias daqui em diante vêm de conteúdo (variações no `base.json`).

| Critério | Meta | Híbrido | Resultado |
| --- | --- | --- | --- |
| Respostas prontas (camada 6) com o item errado | 0 | 0 | atende |
| Item certo chega ao Claude (entre os 3 primeiros acima do limiar) | ≥ 90% | 97,3% (71/73) | atende |
| Ponta a ponta: perguntas sem resposta na camada 8 | 15/15 | 15/15 (`ponta-a-ponta.md`) | atende |

### Camada 6 conservadora

As 4 respostas prontas erradas da rodada anterior:

| ID | Pergunta | 1º TF-IDF | 1º embeddings | Por que errava |
| --- | --- | --- | --- | --- |
| P07 | meu convênio é qual? | ps-operadora 0,68 | ps-operadora | "convênio" só aparecia nas variações da operadora |
| P37 | e quanto custa isso? | ps-esgo 0,80 | ps-esgo | continuação respondida sem a conversa |
| P64 | a empresa cobra alguma coisa de mim pelo vale? | va-operadora 0,55 | va-disponibilizacao | buscadores discordam no 1º lugar |
| P72 | e quanto tempo demora? | va-admissao-prazo 0,79 | va-admissao-prazo | continuação respondida sem a conversa |

As opções pedidas, na ordem de preferência:
- **1º lugar igual nos dois:** adotada; barra o P64.
- **Margem entre o 1º e o 2º do TF-IDF:** não separa (P07 tem margem 0,68 e um acerto, P38, tem 0,08).
- **`LIMIAR_APROVADA` mais alto:** não separa (errados de 0,55 a 0,80, vários acertos abaixo disso).

Para os outros três, duas regras gerais:
- **continuação explícita** ("e quanto…", "isso", "nesse caso", "como falei") nunca recebe resposta pronta e vai para a camada 7, como já acontecia com o caso específico. Vale para todos os modos e resolve P37 e P72;
- **conteúdo:** variações com "convênio", "convenio medico", "plano medico" e "assistência médica" nos itens de Plano de Saúde resolvem o P07.

Custo da regra: o híbrido dá resposta pronta certa em 23 perguntas (eram 27), e as outras 4 vão para a camada 7. Respostas prontas erradas: 0 nos três modos.

### Conteúdo revisado

36 variações novas em 11 itens, com os sinônimos que faltavam nos erros dos relatórios ("vr", "contra cheque", "faltei", "depositado", "creditado", "cartão novo", "convênio", "plano médico", "assistência médica").

**Atenção:** parte das variações é próxima de perguntas do conjunto de avaliação (ex.: "qual o meu convenio medico"). O salto do TF-IDF (hit@1 de 76,7% para 94,5%) é em parte otimista. Para medir sem esse viés, o próximo conjunto de perguntas deve vir do piloto, com perguntas que não serviram para escrever variações.

### Bugs encontrados pela avaliação de ponta a ponta (corrigidos)

1. **`LLM_MAX_TOKENS` 400 cortava a saída estruturada.** Respostas com telefones e canais (segunda via) passam de 400 tokens, a chamada da ferramenta saía incompleta e virava "sem certeza". Padrão agora 800 (é um teto; o custo segue os tokens gerados), com aviso próprio no log quando o corte acontece.
2. **"quanto eu ganho de vale refeição?" virava dado pessoal.** A camada 4 usava a regra da camada 6 para decidir se a base vencia; com a camada 6 conservadora, isso falhava. Agora usa a similaridade, e "quanto eu ganho" seguido de vale ou benefício não é dado pessoal.
3. **"como funciona o banco de horas da empresa?" virava dado pessoal.** Só o banco de horas da própria pessoa ("meu saldo de banco de horas") é dado pessoal; a pergunta de política vai para a camada 8 e vira lacuna.

### Limites que continuam

- **Perguntas sem resposta:** o híbrido deixa 6 das 15 passarem do limiar de busca (scores lexicais de 0,25 a 0,37). Elas vão ao Claude, que devolve confiança baixa; de ponta a ponta, as 15 terminaram na camada 8. A barreira final é o Claude com a conferência de `itensUsados`, não o limiar.
- **Base sem a informação pedida:** P72 ("e quanto tempo demora?" sobre a segunda via) termina na camada 8 porque a resposta aprovada não traz prazo. O comportamento é o correto; quem completa é o conteúdo.

Perguntas: 88 (73 com resposta na base, 15 sem resposta).

## Comparação lado a lado

| Métrica | tfidf | hibrido |
| --- | --- | --- |
| hit@1 (com resposta) | 69/73 (94.5%) | 68/73 (93.2%) |
| hit@3 (com resposta) | 73/73 (100.0%) | 72/73 (98.6%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 68/73 (93.2%) | 67/73 (91.8%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 71/73 (97.3%) | 71/73 (97.3%) |
| Sem resposta abaixo do limiar de geração | 9/15 (60.0%) | 9/15 (60.0%) |
| Resposta aprovada (camada 6) com o item certo | 26 | 23 |
| Resposta aprovada (camada 6) com o item errado | 0 | 0 |

| Categoria | tfidf | hibrido |
| --- | --- | --- |
| direta | 6/6 | 6/6 |
| parafrase | 18/19 | 19/19 |
| digitacao-giria | 20/20 | 19/20 |
| caso-especifico | 12/13 | 12/13 |
| continuacao | 13/15 | 12/15 |
| sem-resposta | 9/15 | 9/15 |

| ID | Esperado | 1º lugar tfidf | 1º lugar hibrido | Mudou |
| --- | --- | --- | --- | --- |
| P06 | va-admissao-valor | va-valor (0.37) | va-admissao-valor (0.98) | passou a acertar |
| P36 | va-admissao-valor | va-admissao-valor (0.71) | va-valor (0.99) | passou a errar |
| P50 | va-disponibilizacao | va-disponibilizacao (0.43) | va-valor (0.99) | passou a errar |

### Três modos

| Métrica | tfidf | embeddings | hibrido |
| --- | --- | --- | --- |
| hit@1 (com resposta) | 69/73 (94.5%) | 60/73 (82.2%) | 68/73 (93.2%) |
| hit@3 (com resposta) | 73/73 (100.0%) | 72/73 (98.6%) | 72/73 (98.6%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 68/73 (93.2%) | 55/73 (75.3%) | 67/73 (91.8%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 71/73 (97.3%) | 61/73 (83.6%) | 71/73 (97.3%) |
| Sem resposta abaixo do limiar de geração | 9/15 (60.0%) | 15/15 (100.0%) | 9/15 (60.0%) |
| Resposta aprovada (camada 6) com o item certo | 26 | 6 | 23 |
| Resposta aprovada (camada 6) com o item errado | 0 | 0 | 0 |

| Categoria | tfidf | embeddings | hibrido |
| --- | --- | --- | --- |
| direta | 6/6 | 6/6 | 6/6 |
| parafrase | 18/19 | 15/19 | 19/19 |
| digitacao-giria | 20/20 | 16/20 | 19/20 |
| caso-especifico | 12/13 | 11/13 | 12/13 |
| continuacao | 13/15 | 12/15 | 12/15 |
| sem-resposta | 9/15 | 15/15 | 9/15 |

## Detalhes: hibrido

Decisões: camada 6 com TF-IDF ≥ 0.55 e o mesmo 1º lugar nos embeddings, fora caso específico e continuação; camada 8 só com TF-IDF < 0.25 e embeddings < 0.89. Score: RRF normalizado (k=60).

| Métrica | Resultado |
| --- | --- |
| hit@1 (com resposta) | 68/73 (93.2%) |
| hit@3 (com resposta) | 72/73 (98.6%) |
| hit@1 e acima do limiar de geração (item chega à esteira) | 67/73 (91.8%) |
| Item certo entre os 3 primeiros acima do limiar (camada 7 recebe) | 71/73 (97.3%) |
| Sem resposta abaixo do limiar de geração | 9/15 (60.0%) |
| Resposta aprovada (camada 6) com o item certo | 23 |
| Resposta aprovada (camada 6) com o item errado | 0 |

### Por categoria

| Categoria | Perguntas | Acertos | Taxa |
| --- | --- | --- | --- |
| direta | 6 | 6 | 100.0% |
| parafrase | 19 | 19 | 100.0% |
| digitacao-giria | 20 | 19 | 95.0% |
| caso-especifico | 13 | 12 | 92.3% |
| continuacao | 15 | 12 | 80.0% |
| sem-resposta | 15 | 9 | 60.0% |

Acerto: hit@1 nas perguntas com resposta; melhor similaridade abaixo do limiar de geração nas sem resposta.

### Similaridade do 1º lugar

| Grupo | Perguntas | 1º lugar: mínimo / mediana / máximo |
| --- | --- | --- |
| Com resposta, acerto no 1º lugar | 68 | 0.98 / 1.00 / 1.00 |
| Com resposta, erro no 1º lugar | 5 | 0.99 / 0.99 / 1.00 |
| Sem resposta na base | 15 | 0.97 / 0.99 / 1.00 |

### Perguntas que erraram (11)

| ID | Categoria | Perfil | Pergunta | Esperado | 1º lugar (similaridade) | 2º e 3º | hit@3 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P36 | continuacao | bruno | como falei, nesse caso quanto seria? (anterior: fui admitido depois do dia 15, como fica o ticket) | va-admissao-valor | va-valor (0.99) | va-desconto-ausencia (0.98), ps-cen1 (0.98) | não |
| P37 | continuacao | ana | e quanto custa isso? (anterior: perdi meu cartão do vale) | va-segunda-via | ps-esgo (1.00) | va-segunda-via (0.98), va-valor (0.98) | sim |
| P42 | sem-resposta | ana | quantos dias de férias eu tenho direito por ano? | sem certeza | va-ferias (0.99) | va-admissao-prazo (0.98), va-desconto-ausencia (0.96) | n/a |
| P44 | sem-resposta | carla | a empresa tem seguro de vida? | sem certeza | ps-operadora (0.99) | va-contracheque (0.98), va-operadora (0.98) | n/a |
| P48 | sem-resposta | bruno | como peço reembolso do vale transporte intermunicipal? | sem certeza | va-segunda-via (0.99) | va-valor (0.99), va-operadora (0.97) | n/a |
| P50 | digitacao-giria | ana | vale refeiçao cai qnd | va-disponibilizacao | va-valor (0.99) | va-disponibilizacao (0.98), va-operadora (0.98) | sim |
| P69 | caso-especifico | carla | vou tirar 30 dias de férias em dezembro, o vale continua? | va-ferias | va-admissao-prazo (0.99) | va-ferias (0.99), va-disponibilizacao (0.95) | sim |
| P72 | continuacao | bruno | e quanto tempo demora? (anterior: perdi meu cartão do ticket) | va-segunda-via | va-admissao-prazo (0.99) | va-segunda-via (0.99), va-valor (0.97) | sim |
| P82 | sem-resposta | bruno | como funciona o banco de horas da empresa? | sem certeza | va-operadora (0.99) | ps-operadora (0.98), va-contracheque (0.98) | n/a |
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
| P40 | sem certeza | va-valor | 0.99 | não | acertou |
| P41 | sem certeza | va-operadora | 0.99 | não | acertou |
| P42 | sem certeza | va-ferias | 0.99 | não | errou |
| P43 | sem certeza | va-operadora | 0.97 | não | acertou |
| P44 | sem certeza | ps-operadora | 0.99 | não | errou |
| P45 | sem certeza | ps-esgo | 1.00 | não | acertou |
| P46 | sem certeza | va-ferias | 0.98 | não | acertou |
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
| P84 | sem certeza | ps-esgo | 1.00 | não | errou |
| P85 | sem certeza | va-admissao-prazo | 1.00 | não | acertou |
| P86 | sem certeza | va-admissao-prazo | 0.98 | não | errou |
| P87 | sem certeza | ps-sem-plano | 1.00 | não | acertou |
| P88 | va-operadora | va-operadora | 1.00 | não | acertou |
