# Agente de IA de Pessoas · Grupo Flamboyant (back-end)

## Regras de trabalho (obrigatórias)
- Nunca faça commit, push, deploy (Vercel ou outro) nem publique pacotes. O desenvolvedor faz isso manualmente.
- Antes de qualquer alteração em arquivos, explique o que pretende mudar e em quais arquivos, e espere a aprovação. Não crie, edite nem apague arquivos sem aprovação.
- Não rode comandos que alterem o projeto (instalar ou remover pacotes, apagar arquivos, git checkout, git reset, git restore) sem aprovação.
- Pode ler arquivos e rodar comandos só de leitura e verificação (typecheck, lint, test) sem pedir.
- Não suba servidor na porta 3333; o desenvolvedor mantém o npm run dev rodando.
- Ao terminar, liste os arquivos alterados e não faça commit.

## O projeto

API Fastify + TypeScript da demonstração local de um chatbot de RH para WhatsApp. O front-end React fica no repositório irmão `../agente-ia-rh-frontend` e conversa com esta API em `/api`, porta 3333. Todos os dados são fictícios. Detalhes de instalação, variáveis, rotas e esteira estão no `README.md`.

## Regras que não mudam sem pedir

- **`src/data/base.json` é a única fonte de respostas do agente.** O formato do arquivo não muda. A camada 7 só gera com trechos da base liberados para o perfil, não chama o Claude sem item relevante e descarta resposta cujo `itensUsados` venha vazio ou com id não enviado.
- O campo `observacao` dos itens é anotação interna: nunca vai para o Claude, para o chat nem para o `GET /api/base`.
- IA só na camada 7 (Claude Haiku 5.5); as demais camadas são regras e respostas aprovadas.
- Uma única mensagem (balão) por resposta: cada balão tem custo no WhatsApp.
- Textos fixos do bot só em `src/esteira/mensagens.ts`.
- Dados de confirmação (CPF, nascimento) nunca saem nas rotas, no log nem no prompt; mensagens da identificação entram no histórico e no log como "(dados de identificação omitidos)" (`mensagemDeIdentificacao`, interno: a rota não devolve).
- CPF, telefone e datas do texto do colaborador são mascarados (`src/seguranca/mascarar.ts`) no trecho do log, nas lacunas e na fronteira do Claude (`gerador-claude.ts`, só pergunta e perguntas do histórico: trechos da base e respostas do bot têm telefones do RH). A busca e a camada 2 usam a mensagem original.
- Bloqueio da identificação **por perfil** (no produto, por telefone), em `src/esteira/controle-perfil.ts`: 3 confirmações erradas bloqueiam por `BLOQUEIO_MINUTOS` (padrão 30) em todas as sessões. Sessão nova ou reinício da conversa não libera. O limite de mensagens por minuto (`LIMITE_POR_MINUTO`, padrão 20) também é por perfil; as mensagens do modo atendente não contam e são sempre encaminhadas. `POST /api/chat/desbloquear` existe só para a demonstração; no produto, quem libera é o RH.
- Gasto do dia com o Claude e tentativas/bloqueios por perfil sobrevivem ao reinício (`src/armazenamento/`). A memória é a fonte da verdade; `EstadoRuntime` restaura ao subir e grava o snapshot a cada mudança, pela interface `ArmazenamentoEstado` (hoje `ArmazenamentoArquivo` em `ESTADO_ARQUIVO`, padrão `./dados-runtime/estado.json`, pasta no `.gitignore` porque terá identificadores de colaboradores). Gravação atômica (`.tmp` + rename); arquivo ilegível sobe vazio, com aviso e cópia em `.corrompido` (só a mais recente). Na carga, descarta bloqueios vencidos e gastos de outro dia (fuso America/Sao_Paulo). O limite por minuto fica só em memória. Testes e scripts usam `ArmazenamentoMemoria`. Com mais de uma instância, a interface precisa virar operações assíncronas por chave (Redis/Postgres), e aí `estaBloqueado` e o orçamento passam a ser `await`.
- Lacunas e alertas ainda ficam só em memória (somem no reinício). Persistir as lacunas depende de uma regra de retenção a definir com o RH e o jurídico, porque guardam texto dos colaboradores (já mascarado).
- Memória da conversa (`src/rag/memoria.ts`) só com trocas de conteúdo das camadas 6 a 8: nunca identificação, comandos, alertas, atendente, condução, fora de escopo ou dado pessoal. Reescrita da pergunta (`src/rag/reescrita.ts`) só em continuações e só com chave; sem chave, concatenação.
- Camada 7 com LangChain (`ChatAnthropic` + `withStructuredOutput`). Toda chamada ao Claude (resposta, reescrita, resumo) passa por orçamento, limite por minuto e timeout, e o custo vem do `usage_metadata` (que já inclui os tokens de cache em `input_tokens`). O `claude-haiku-5-5` não aceita `temperature`.
- **A busca está congelada até o piloto.** Padrão `RETRIEVER=hibrido` (critérios e resultados em `docs/avaliacao/busca-hibrida.md` e `ponta-a-ponta.md`). Novas melhorias devem vir de conteúdo (variações no `base.json`), não de algoritmo: não mexer em limiares, fusão, regra da camada 6 ou índice sem pedido explícito e sem rodar `npm run avaliar:busca` e `npm run avaliar:ponta-a-ponta`.
- Todos os buscadores aplicam o filtro de perfil antes da busca, nunca depois. No híbrido, as decisões das camadas 6 a 8 vêm das marcações `aprovado` e `relevante` do buscador (`passaAprovada`/`passaGerada` em `src/esteira/busca.ts`).
- Camada 6 conservadora: no híbrido, só com o mesmo 1º lugar no TF-IDF e nos embeddings; em todos os modos, continuação explícita e caso específico vão para a camada 7. Meta: nenhuma resposta pronta com o item errado.
- Dado pessoal (camada 4) roda antes das camadas 6 e 7, por regra explícita (`DADO_PESSOAL` em `listas-seguranca.ts`: salário, holerite, contracheque, saldo de férias, banco de horas da pessoa, descontos do mês, 13º, PLR, adiantamento). Só cede à base quando a pergunta cita um termo de tema (`temas.json` → `termos`), nunca por similaridade: no híbrido, "qual o valor do meu salário?" tinha score máximo no item do vale.
- Trava da camada 6: resposta pronta só quando a pergunta cita o tema do item (`mencionaTema`). Tema novo na base precisa de `termos` em `temas.json`: sem eles, ou com tema inexistente, a subida falha (`verificarTemas` em `src/data/carregar.ts`). Erros de formato em `base.json` e `perfis.json` mostram o id e a posição (ex.: "item va-valor [12].revisadoEm").
- Logs: `modoLlm` e tokens só quando a camada 7 foi usada (`nao-usada` nas outras), em `camposDoLog` (`src/routes/chat.ts`).
- `LLM_MAX_TOKENS` padrão 800: com 400, respostas longas cortavam a saída estruturada.
- O índice dos embeddings tem só pergunta principal e variações (sem a resposta aprovada).
- A camada 7 tira a saudação do começo da resposta do Claude quando a conversa já começou (`removerSaudacaoInicial`).
- Trechos da camada 7: os 3 primeiros relevantes e os seguintes a até `MARGEM_TRECHOS` (0,05) do 1º, até `MAX_TRECHOS` (5), em `dentroDaMargem` (`src/esteira/busca.ts`). A oferta de atendente só sai na camada 8 e quando o Claude devolve confiança abaixo de 0,7; o prompt proíbe o Claude de oferecer.
- `llm.chamadas` no `/api/chat` detalha cada chamada ao Claude (reescrita, resumo, resposta): o resumo da memória pode custar numa resposta da camada 6.
- `.npmrc` com `legacy-peer-deps` é necessário: o `@langchain/community` declara o stagehand como dependência opcional, que exige `zod` 3 e `dotenv` 16. Não existe subpacote só com os embeddings do HuggingFace. Não remover sem testar `npm install`.
- Condução da conversa, fora de escopo e dado pessoal não geram lacuna nem contam para o transbordo automático.

## Mapa do código

- `src/esteira/pipeline.ts`: orquestra as 8 camadas (`src/esteira/camadas/`).
- `src/esteira/controle-perfil.ts`: tentativas, bloqueio e mensagens por minuto de cada perfil.
- `src/armazenamento/`: interface do estado persistido, implementações em arquivo e em memória e `EstadoRuntime` (carga e gravação).
- `src/esteira/conversa.ts`: sinais de continuação, caso específico e temas sem lacuna.
- `src/rag/`: interface `Buscador` com `BuscadorTfidf` e `BuscadorEmbeddings` (LangChain, `MemoryVectorStore`, modelo e5 local), índice e embeddings. `RETRIEVER` escolhe o buscador; cada um tem os próprios limiares.
- `src/esteira/gerador.ts`, `gerador-claude.ts`, `prompt-sistema.ts`: camada 7 (resposta, reescrita e resumo).
- Testes do Claude usam `test/helpers/chat-falso.ts` (modelo de chat falso no formato do LangChain), nunca a rede.
- `src/routes/`: rotas HTTP. `src/data/`: base, perfis e temas (validados ao subir).

## Testes e qualidade

- `npm test`, `npm run test:rotas`, `npm run test:cobertura` (meta de 80% das linhas). Os testes nunca chamam o Claude de verdade e usam `RETRIEVER=tfidf`.
- `npm run test:rag` testa o buscador por embeddings com o modelo real (baixa para `.cache/`).
- `npm run avaliar:busca` mede a busca sobre `test/avaliacao/perguntas.json`. Antes de trocar o buscador padrão ou mexer em limiares, rode a avaliação e registre em `docs/avaliacao/`. Limiares se escolhem pela distribuição do conjunto, não por pergunta.
- Testes de rota em `test/rotas/`, um arquivo por rota, com o helper `test/helpers/app.ts`.
- Documentação de qualidade (ISTQB/ISO 25010) em `docs/qualidade/`. Ao mudar a esteira, as rotas ou a base, atualize o catálogo de testes e a matriz de rastreabilidade.
- Antes de commitar: `npm run typecheck`, `npm run lint` e `npm test` sem erros.
