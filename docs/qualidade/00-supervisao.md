# QA0 · Supervisão

| Campo | Valor |
| --- | --- |
| Produto | Agente de IA de Pessoas (demonstração local) |
| Empresa | Grupo Flamboyant · TI, área demandante Pessoas e Cultura Organizacional |
| Recurso em teste | Atendimento do colaborador pela esteira de 8 camadas e rotas da API |
| Referências | ISTQB (glossário e processo de teste), ISO/IEC 25010 (modelo de qualidade de produto) |
| Data | 22/10/2026 |

## 1. Fluxo

Os papéis trabalham em sequência; cada um usa a saída do anterior como base de teste.

```
QA1 Revisor do recurso  →  QA2 Plano de Teste  →  QA3 Catálogo de Testes  →  QA0 Revisão final
(teste estático)           (o que e como testar)   (casos e rastreabilidade)   (consistência)
```

1. **QA1** lê o README, o código (`src/`) e os testes existentes e descreve o recurso como está implementado. O que a documentação não responde vira Lacuna, não pergunta no chat.
2. **QA2** define escopo pela ISO 25010, ambiente, critérios de entrada e saída, condições de teste (CT) e riscos.
3. **QA3** transforma as condições em casos de teste (TC) atômicos, liga cada caso ao teste automatizado que o cobre e monta a matriz de rastreabilidade.
4. **QA0** revisa os três documentos e registra as inconsistências (seção 4).

## 2. Entregáveis

| Papel | Arquivo | Conteúdo obrigatório |
| --- | --- | --- |
| QA0 | [00-supervisao.md](00-supervisao.md) | Fluxo, entregáveis, critérios de pronto, revisão final |
| QA1 | [01-revisao-do-recurso.md](01-revisao-do-recurso.md) | Descrição do recurso (funcionalidade, interação, identificação, sessão, transbordo, mensagens, custos, rotas), achados, Lacunas, riscos de produto |
| QA2 | [02-plano-de-teste.md](02-plano-de-teste.md) | Contexto, Escopo, Objetivos do Teste, Ambiente de Teste, Condições de Teste, Lacunas, Riscos |
| QA3 | [03-catalogo-de-testes.md](03-catalogo-de-testes.md) | Tabela de casos (ID, resumo, descrição, CT, prioridade, etapas e resultados, tipo, referência), matriz CT × TC, condições sem caso |

## 3. Critérios de pronto (*Definition of Done*)

| Documento | Critério | Situação |
| --- | --- | --- |
| Todos | Português, terminologia ISTQB, sem travessões, sem vírgula antes de "e", vírgula depois de expressão de tempo no início da frase | Atendido (ver I-07) |
| QA1 | Cada camada e cada rota descrita a partir do código, não só do README | Atendido |
| QA1 | Pendências conhecidas com o RH listadas como Lacunas (VA proporcional, 8% a 25%, VA de estagiário, canal de dados pessoais, tom de voz, contatos, horário, retenção) | Atendido (L-01 a L-08) |
| QA1 | Riscos de produto com probabilidade, impacto e mitigação | Atendido (R-01 a R-12) |
| QA2 | Escopo e fora de escopo pelas características da ISO 25010 pedidas | Atendido |
| QA2 | Condições numeradas, agrupadas por camada e por rota, com explícitas e implícitas | Atendido (CT-01 a CT-100, implícitas com *) |
| QA3 | Todo caso aponta ao menos uma condição; todo caso automatizado aponta arquivo e nome do teste | Atendido |
| QA3 | Casos manuais para o que não é automatizável (qualidade e tom do Claude, visual do simulador, roteiro de demonstração) | Atendido (TC-041, TC-064 a TC-066) |
| QA3 | Matriz de rastreabilidade completa e lista de condições sem caso | Atendido |
| Execução | `npm test` sem falhas no commit da documentação | Atendido (148 testes) |

## 4. Revisão final e inconsistências

| ID | Inconsistência | Documentos | Tratamento |
| --- | --- | --- | --- |
| I-01 | O risco R-03 (contorno do bloqueio abrindo nova sessão) aparece no Plano como mitigado por CT-13, CT-14 e CT-62, mas nenhuma dessas condições verifica uma nova sessão do mesmo perfil depois do bloqueio. O comportamento atual permite 3 novas tentativas. | QA1 A-04 e R-03, QA2 7.1 | Criar a condição CT-101 "Depois do bloqueio, uma nova sessão do mesmo perfil continua bloqueada" assim que a Lacuna L-09 for respondida. Hoje ela falharia; tratar como defeito potencial de segurança. |
| I-02 | A Usabilidade da interface está fora do escopo do Plano, mas o Catálogo tem casos do simulador (TC-064 a TC-066). | QA2 2.2, QA3 1.12 | Mantidos e identificados como "apoio à demonstração"; não avaliam usabilidade. |
| I-03 | CT-16 não tem caso de teste e CT-20 está só parcialmente coberto. | QA2 5.2 e 5.3, QA3 seção 3 | Recomendações de testes automatizados registradas no Catálogo. |
| I-04 | CT-40 (item sensível) depende de alterar uma cópia local da base, porque nenhum item real é sensível (A-03). | QA1 A-03, QA2 L-13, QA3 TC-031 | Aceito para a demonstração; revisar quando o RH responder L-13. |
| I-05 | CT-94 usa 500 ms como limite, mas não há requisito de tempo de resposta (L-10). | QA2 5.11 e 6, QA3 TC-062 | O resultado de TC-062 é informativo até L-10 ser respondida. |
| I-06 | TC-040 e TC-041 dependem do comportamento não determinístico do Claude e de julgamento humano; não há critério de aceite (L-12). | QA2 6, QA3 1.7 | Registrar as respostas obtidas e revisar com o RH. Não bloqueiam o critério de saída até L-12 ser respondida. |
| I-07 | Alguns nomes de testes automatizados citados no Catálogo têm vírgula antes de "e" (ex.: "pedido de atendente faz transbordo, e a sessão fica com o atendente até encerrar"). | QA3 | Mantidos como estão no código, porque a referência precisa bater com o nome do teste. |
| I-08 | O README do back-end está desatualizado em dois pontos: a tabela de Endpoints não lista `/api/alertas` e `/api/lacunas` e o Mapa da esteira não cita dado pessoal, continuação da conversa e restrição à base. | QA1 A-01 e A-02 | Corrigir o README fora desta entrega de documentação. |
| I-09 | A Revisão (QA1) cita 9 rotas; o Plano agrupa `/api/alertas` e `/api/lacunas` num bloco único de condições. | QA1 2.8, QA2 5.10 | Sem impacto: as duas rotas têm o mesmo contrato e as mesmas condições. |

## 5. Próximos passos

1. Levar as Lacunas L-01 a L-14 ao RH e à TI com responsável e prazo.
2. Implementar os testes recomendados para CT-16 e CT-20 e decidir CT-101 (I-01).
3. Executar os casos manuais nos modos roteirizado e Claude antes da próxima demonstração e registrar os resultados.
4. Atualizar este conjunto de documentos sempre que a base, a esteira ou as rotas mudarem.
