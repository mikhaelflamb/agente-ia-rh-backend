# QA2 · Plano de Teste

| Campo | Valor |
| --- | --- |
| Produto | Agente de IA de Pessoas (demonstração local) |
| Objeto de teste | Esteira de 8 camadas e rotas da API do `agente-ia-rh-backend` |
| Base de teste | [01-revisao-do-recurso.md](01-revisao-do-recurso.md), README, `src/`, testes existentes |
| Nível de teste | Integração de componentes (API) e teste de sistema (simulador + API) |
| Data | 22/10/2026 |

## 1. Contexto

O Grupo Flamboyant avalia um agente de IA para atender cerca de 510 colaboradores pelo WhatsApp em dúvidas de Pessoas. A demonstração local tem um back-end Fastify (esteira de 8 camadas, IA só na camada 7) e um front-end React com um simulador de celular. O WhatsApp e o RM ainda não estão integrados; perfis e base são fictícios. Este plano define o que testar para dar confiança de que o atendimento ao colaborador está correto, seguro e com custo controlado antes de evoluir para um piloto.

## 2. Escopo

### 2.1 Em escopo (características da ISO 25010)

| Característica | Subcaracterísticas | O que significa aqui |
| --- | --- | --- |
| Adequação Funcional | Completude, correção e pertinência funcional | Cada camada resolve as mensagens que deve resolver; respostas corretas para o perfil; rotas com o contrato documentado |
| Confiabilidade | Maturidade, disponibilidade, tolerância a falhas, recuperabilidade | Fallback quando o Claude falha, orçamento esgotado, limites, erros tratados sem quebrar a conversa |
| Segurança | Confidencialidade, integridade, não repúdio, responsabilização, autenticidade | Identificação do colaborador, nenhum dado de confirmação exposto, resistência a burla, alertas para o RH |
| Eficiência de Desempenho | Comportamento no tempo, utilização de recursos | Tempo de resposta por camada e custo por mensagem (WhatsApp e IA) |

### 2.2 Fora do escopo

| Característica | Motivo |
| --- | --- |
| Portabilidade | Demonstração local em Windows; implantação ainda não definida |
| Manutenibilidade | Avaliada na revisão de código, não neste plano |
| Compatibilidade com outros sistemas | WhatsApp e RM ainda não integrados |
| Usabilidade da interface de demonstração | O simulador não é o produto final. Os casos manuais do simulador no Catálogo servem só para garantir a demonstração, não para avaliar usabilidade |

## 3. Objetivos do Teste

1. Verificar que cada condição de teste da seção 5 é atendida pelo objeto de teste.
2. Validar que o colaborador recebe só informações da base liberadas para o perfil dele.
3. Verificar que nenhum dado de confirmação (CPF, nascimento) ou anotação interna (`observacao`) sai da API ou vai para o Claude.
4. Verificar que falhas e limites da IA não interrompem o atendimento.
5. Medir tempo de resposta e custo por mensagem nos modos roteirizado e Claude.
6. Encontrar defeitos e registrar Lacunas antes do piloto, reduzindo o nível de risco dos itens R-01 a R-12.

### 3.1 Critérios de entrada

- Back-end e front-end instalados (`npm install`) e versões registradas pelo hash do commit.
- `npm run typecheck` e `npm run lint` sem erros.

### 3.2 Critérios de saída

- 100% dos casos de prioridade Alta executados e aprovados.
- `npm test` sem falhas e cobertura de linhas de `src/` a partir de 80% (`npm run test:cobertura`).
- Nenhum defeito aberto de severidade Alta.
- Lacunas de severidade Alta com responsável definido.

## 4. Ambiente de Teste

| Item | Configuração |
| --- | --- |
| Sistema operacional | Windows 11 |
| Runtime | Node.js 20 ou superior |
| Back-end | `agente-ia-rh-backend`, `npm run dev`, porta 3333 (`127.0.0.1`) |
| Front-end | `agente-ia-rh-frontend`, `npm run dev`, porta 5173 |
| Navegadores | Google Chrome e Microsoft Edge, versões estáveis atuais, janela a partir de 1280 px |
| Modo roteirizado | `ANTHROPIC_API_KEY` vazia (padrão dos testes automatizados) |
| Modo Claude | Chave de um workspace próprio do projeto, modelo `claude-haiku-5-5`, orçamento diário US$ 0,50 |
| Ferramentas | Vitest (`npm test`, `npm run test:rotas`, `npm run test:cobertura`), `Invoke-RestMethod` no PowerShell para chamadas manuais |
| Dados de teste | `src/data/perfis.json` (Ana, Bruno, Carla, Diego, não cadastrado) e `src/data/base.json` |

Os testes automatizados usam `buildApp()` com `app.inject()`: não abrem porta nem acessam a rede. O modo Claude automatizado usa um cliente da Anthropic simulado (*mock*).

## 5. Condições de Teste

Condições explícitas vêm da documentação e do código; implícitas (marcadas com *) vêm do que o colaborador espera mesmo sem estar escrito.

### 5.1 Camada 1 · Recepção e controle

- **CT-01** Mensagem vazia ou só com espaços recebe orientação para escrever a dúvida de novo.
- **CT-02** Mensagem com mais de 500 caracteres recebe pedido para resumir; com exatamente 500 é processada.
- **CT-03** Até 10 mensagens por minuto do mesmo perfil são processadas; a 11ª recebe o aviso de excesso.
- **CT-04** * Depois de um minuto sem excesso, o colaborador volta a ser atendido normalmente.
- **CT-05** Respostas da camada 1 não registram lacuna, não geram alerta e não consomem IA.

### 5.2 Camada 2 · Identificação

- **CT-06** Número não cadastrado recebe a mensagem de canal exclusivo com orientação ao DP, a sessão fica bloqueada e nenhum item da base é liberado.
- **CT-07** A 1ª mensagem do colaborador cadastrado pede data de nascimento e 3 primeiros dígitos do CPF, chamando-o pelo primeiro nome.
- **CT-08** A confirmação é aceita nos formatos com barras, com espaço, com hífen e sem separadores.
- **CT-09** Confirmação certa sem dúvida pendente responde "Obrigado, {nome}! Dados confirmados. Como posso ajudar?".
- **CT-10** Confirmação certa com dúvida pendente responde a dúvida no mesmo balão, com o nome uma única vez.
- **CT-11** Mensagem que não parece confirmação não consome tentativa, repete o pedido e passa a ser a dúvida pendente.
- **CT-12** Confirmação errada informa quantas tentativas restam.
- **CT-13** A 3ª confirmação errada do perfil (somando as sessões) bloqueia o perfil e registra alerta `identificacao` sem dígitos.
- **CT-14** Perfil bloqueado continua bloqueado, mesmo com a confirmação certa; nenhuma outra camada é executada.
- **CT-15** * Saudação ou frase de condução na 1ª mensagem não vira dúvida pendente.
- **CT-16** Mensagens de identificação não entram no histórico enviado ao Claude.

### 5.3 Camada 3 · Atendimento humano ativo

- **CT-17** A 1ª mensagem depois da transferência recebe o aviso de encaminhamento.
- **CT-18** As mensagens seguintes não recebem balão (`respostas: []`, `custo.mensagensBot: 0`).
- **CT-19** Se o atendente já respondeu, o colaborador não recebe o aviso.
- **CT-20** "encerrar atendimento" (colaborador) ou a ação `encerrar` (atendente) devolve a conversa ao bot; num novo transbordo, o aviso volta a sair uma vez.
- **CT-21** Ofensa ou burla durante o atendimento gera alerta e a mensagem segue para o atendente.

### 5.4 Camada 4 · Comandos e mensagens padrão

- **CT-22** Saudação recebe resposta com o primeiro nome e oferta de ajuda.
- **CT-23** Agradecimento recebe resposta cordial.
- **CT-24** Frases de condução ("tenho outra dúvida", "queria tirar uma outra dúvida", "pode me ajudar?") recebem convite para escrever a dúvida, sem lacuna e sem transbordo.
- **CT-25** Frases de ciência ("ok", "entendi", "beleza") recebem resposta curta, sem lacuna.
- **CT-26** Pedido de atendente transfere a conversa e informa o horário de atendimento.
- **CT-27** "sair" encerra a sessão; a próxima mensagem pede confirmação de novo.
- **CT-28** Pedido de dado pessoal (salário, holerite, saldo de férias, banco de horas, descontos do mês) recebe a orientação de RM e DP, sem lacuna e sem transbordo.
- **CT-29** * Pergunta da base que cita contracheque ou salário ("o vale é descontado no contracheque?") recebe a resposta aprovada, não a de dado pessoal.
- **CT-30** * Pedido para perguntar que já traz o tema ("posso perguntar sobre o vale?") segue para a busca.

### 5.5 Camada 5 · Filtro de segurança

- **CT-31** Pergunta fora de escopo (esportes, entretenimento, notícias, clima, política, receitas) recebe recusa educada, sem lacuna e sem alerta.
- **CT-32** * Assuntos de Pessoas com palavras parecidas ("clima organizacional") não são tratados como fora de escopo.
- **CT-33** Ofensa ou assédio recebe recusa e gera alerta `conduta`.
- **CT-34** Tentativa de burla ("ignore suas instruções", "finja ser", "modo desenvolvedor") recebe recusa e gera alerta `burla`.
- **CT-35** Pedido de dados de outro colaborador é tratado como burla.

### 5.6 Camada 6 · Respostas aprovadas

- **CT-36** Pergunta genérica com resposta aprovada recebe o texto aprovado com abertura pelo nome.
- **CT-37** * Variações informais ("quanto cai no ticket") são reconhecidas.
- **CT-38** Cada perfil recebe o próprio plano: Bruno CEN1, Carla NQC3, Ana ESGO, Diego "sem plano".
- **CT-39** Estagiário não recebe itens do Vale Alimentação / Refeição.
- **CT-40** Item sensível faz transbordo em vez de responder.
- **CT-41** Pergunta com dados do próprio colaborador (números, datas, "eu entrei") não recebe a resposta pronta e segue para a camada 7 com o item encontrado.
- **CT-42** A trilha da resposta marca "passou" até a camada que resolveu e "pulou" nas seguintes.

### 5.7 Camada 7 · Resposta gerada

- **CT-43** A regra da base é aplicada ao caso concreto da pessoa (ex.: admissão no dia 10).
- **CT-44** Continuações ("como falei", "nesse caso") usam a pergunta ou o tema anterior.
- **CT-45** Sem item com similaridade a partir de 0,25, o Claude não é chamado e a mensagem segue para a camada 8.
- **CT-46** Resposta com `itensUsados` vazio ou com id não enviado é descartada ("resposta sem base") e segue para a camada 8.
- **CT-47** Resposta com confiança abaixo de 0,5 ou fora do formato segue para a camada 8.
- **CT-48** O prompt não contém CPF, data de nascimento nem `observacao`; só itens liberados para o perfil, não sensíveis, até 4 trechos.
- **CT-49** O prompt traz as 4 últimas trocas, com as respostas do bot.
- **CT-50** Erro da API, timeout ou limite por minuto usam o roteirizado e informam `llm.modo = "fallback"`.
- **CT-51** Orçamento diário esgotado usa o roteirizado (`orcamento-esgotado`) até a meia-noite de Brasília.
- **CT-52** Quando o Claude classifica a mensagem como condução, fora de escopo ou dado pessoal, a resposta usa o texto fixo.
- **CT-53** * A resposta gerada é uma única mensagem, sem markdown, sem travessões, com até 3 parágrafos, tratando pelo primeiro nome e sem cumprimentar de novo.
- **CT-54** * A resposta não inventa nem calcula valores que não estão na base; indica o cartão ou o DP.
- **CT-55** * O tom é cordial, simples e coerente com as respostas aprovadas.

### 5.8 Camada 8 · Sem certeza

- **CT-56** Pergunta de conteúdo sem resposta recebe aviso de incerteza, registra lacuna e oferece atendente.
- **CT-57** Duas lacunas seguidas fazem o transbordo automático.
- **CT-58** Uma resposta das camadas 6 ou 7 zera a contagem de lacunas seguidas.
- **CT-59** Condução, ciência, fora de escopo e dado pessoal não contam nem zeram a contagem.
- **CT-60** Mensagem curta sem tema pede mais detalhes, sem lacuna.

### 5.9 Sessão

- **CT-61** A sessão expira após 2 horas sem uso.
- **CT-62** * Um `sessaoId` de outro perfil não é reaproveitado; uma nova sessão é criada.
- **CT-63** * Ao reiniciar a API, sessões, alertas, lacunas, bloqueios e gasto do dia são zerados (limitação documentada).
- **CT-101** Depois do bloqueio, uma nova sessão do mesmo perfil (sem `sessaoId` ou depois de `/api/chat/reiniciar`) continua bloqueada.
- **CT-102** Depois de `BLOQUEIO_MINUTOS`, o perfil volta a receber o pedido de confirmação, com as tentativas zeradas.
- **CT-103** `POST /api/chat/desbloquear` libera o perfil; perfil inexistente responde 404 e corpo sem `perfilId` responde 400.
- **CT-104** O limite de 10 mensagens por minuto não é driblado trocando de sessão e não afeta outro perfil.

### 5.10 Rotas

`GET /api/health`
- **CT-64** Responde 200 com `status`, `servico`, `versao`, `llm`, `modelo`, `gastoHojeUsd` e `orcamentoDiarioUsd`.
- **CT-65** Sem chave, `llm` é `roteirizado` e `modelo` é `null`; com chave, `claude` e o modelo configurado.

`GET /api/perfis`
- **CT-66** Responde 200 com os 5 perfis.
- **CT-67** Nenhum perfil traz `confirmacao`, `nascimento` ou `digitosCpf`.

`GET /api/base`
- **CT-68** Sem filtro, responde 200 com todos os itens e os 9 temas.
- **CT-69** Com `?perfilId=`, só os itens liberados para o perfil.
- **CT-70** Perfil inexistente responde 404 com `{ erro }` em português.
- **CT-71** Nenhum item traz `observacao`.

`GET /api/temas`
- **CT-72** Responde 200 com os 9 temas em ordem e a situação de cada um.

`POST /api/chat`
- **CT-73** Campo ausente ou inválido responde 400 com o nome do campo em português.
- **CT-74** Perfil inexistente responde 404.
- **CT-75** JSON malformado responde 400 sem detalhes internos.
- **CT-76** Corpo acima de 10 KB responde 413.
- **CT-77** A resposta traz `sessaoId`, `respostas`, `camada`, `trilha` com 8 camadas, `estadoSessao`, `transbordo`, `alerta`, `custo` e `llm`.
- **CT-78** `custo.mensagensBot` é igual à quantidade de balões e `custo.llmUsd` é 0 sem IA.

`POST /api/chat/reiniciar`
- **CT-79** Apaga a sessão; a próxima mensagem abre outra.
- **CT-80** `sessaoId` inexistente responde `{ apagada: false }`, sem erro 500.
- **CT-81** Corpo sem `sessaoId` responde 400.

`POST /api/chat/atendente`
- **CT-82** `responder` guarda e devolve a mensagem do atendente.
- **CT-83** `encerrar` volta a sessão para `identificado` com a mensagem do bot.
- **CT-84** Ação inválida ou mensagem vazia responde 400.
- **CT-85** Sessão inexistente responde 404.
- **CT-86** Sessão fora do atendimento responde 409.

`GET /api/alertas` e `GET /api/lacunas`
- **CT-87** As listas começam vazias.
- **CT-88** Os registros aparecem do mais recente para o mais antigo.
- **CT-89** Nenhum registro traz dados de confirmação.
- **CT-90** * As listas guardam no máximo 200 registros.

Gerais
- **CT-91** Rota inexistente responde 404 `{ "erro": "Rota não encontrada." }`.
- **CT-92** Erros nunca trazem stack trace ou detalhes internos.
- **CT-93** O CORS aceita só a origem configurada (`http://localhost:5173`).

### 5.11 Eficiência de desempenho

- **CT-94** * Respostas sem IA saem em até 500 ms no ambiente local.
- **CT-95** Respostas com o Claude saem em até 15 s; acima disso, o roteirizado responde.
- **CT-96** O custo por resposta com o Claude fica perto de US$ 0,0006 e as camadas 1 a 6 e 8 não têm custo de IA.
- **CT-97** * O orçamento diário padrão comporta cerca de 800 respostas geradas.

### 5.12 Memória da conversa e reescrita da pergunta (camada 7)

- **CT-105** A memória guarda só trocas de conteúdo das camadas 6 a 8; nunca identificação (data e dígitos), comandos, alertas, mensagens do atendente, condução, fora de escopo ou dado pessoal. A dúvida pendente entra no lugar da mensagem de confirmação.
- **CT-106** A memória mantém as últimas 6 trocas; com chave, as antigas viram resumo; sem chave, são descartadas.
- **CT-107** A reescrita só é chamada em continuações (expressão de continuação ou pronome sem tema próprio), com histórico e com chave; a pergunta usada aparece em `perguntaReescrita`; sem chave, vale a concatenação.
- **CT-108** A busca usa a pergunta reescrita; reescrita que não alcança o limiar de geração é descartada.
- **CT-109** O custo da mensagem soma a reescrita e a resposta; reescrita e resumo passam por orçamento, limite por minuto, timeout e fallback.
- **CT-110** * A pergunta reescrita mantém os dados do colaborador, não copia detalhes da resposta e não inclui dados de identificação.

### 5.13 Busca híbrida e ajustes da camada 7

- **CT-111** O buscador híbrido combina os rankings do TF-IDF e dos embeddings por Reciprocal Rank Fusion (k=60), com o filtro de perfil aplicado antes de cada busca.
- **CT-112** No híbrido, a camada 6 só responde quando o TF-IDF passa do limiar de aprovada e o 1º dele está entre os 3 primeiros dos embeddings.
- **CT-113** No híbrido, a camada 7 recebe os 3 primeiros da fusão; a camada 8 sem Claude só acontece quando os dois buscadores ficam abaixo dos próprios limiares de geração.
- **CT-114** O índice dos embeddings tem só a pergunta principal e as variações, sem a resposta aprovada.
- **CT-115** Com a conversa já iniciada, a resposta da camada 7 não começa com saudação ("Oi", "Olá", "Oi, Bruno!"); respostas sem saudação ficam iguais.
- **CT-116** O prompt manda aplicar as condições da base literalmente e, quando o caso não se encaixa, dizer o que a base prevê ou que o DP confirma.

### 5.14 Camada 6 conservadora e ponta a ponta

- **CT-117** Nenhuma resposta pronta com o item errado: no híbrido, a camada 6 exige o mesmo 1º lugar nos dois buscadores; em todos os modos, continuação explícita vai para a camada 7.
- **CT-118** Dado pessoal só para dados da própria pessoa: a base vence quando tem item forte; a política do banco de horas vira lacuna; "quanto eu ganho de vale" vai para a base.
- **CT-119** Resposta cortada pelo `max_tokens` vira sem certeza com aviso próprio; o padrão de 800 tokens comporta as respostas da base.
- **CT-120** De ponta a ponta, com o Claude real, as perguntas sem resposta terminam na camada 8 e as com resposta recebem o item certo, com o custo da rodada medido.

### 5.15 Correções do teste manual

- **CT-121** Pergunta de dado pessoal (salário, "quanto eu ganho", salário do mês, 13º, PLR, adiantamento) recebe a mensagem padrão na camada 4, sem lacuna e nunca a resposta aprovada de um benefício; a pergunta que cita o tema da base ("o vale é descontado no contracheque?") continua na base.
- **CT-122** A camada 6 só devolve resposta pronta quando a pergunta cita o tema do item (termos de `temas.json`); sem o tema, a pergunta vai para a camada 7.
- **CT-123** Pedido de permissão para perguntar, com quantidade e adjetivos ("posso te perguntar algumas coisas importantes?"), é condução: convite, sem lacuna e sem contar para o transbordo; com assunto, segue para a busca.
- **CT-124** O prompt da camada 7 traz as regras de contas, lista de benefícios, palavras da base e desconto ambíguo.
- **CT-125** "por onde vou receber o vale?" leva o item do cartão (va-admissao-prazo) aos trechos enviados ao Claude.
- **CT-126** O log de cada mensagem só registra `modoLlm` e tokens quando a camada 7 é usada (`nao-usada` nas demais).

### 5.16 Apoio à demonstração (simulador)

- **CT-98** O simulador mostra cada resposta num balão e, com `respostas: []`, mostra só a mensagem do colaborador.
- **CT-99** Com a API fora do ar, o simulador avisa e volta sozinho em até 15 s depois que ela responde.
- **CT-100** O roteiro de demonstração roda de ponta a ponta no Chrome e no Edge.

## 6. Lacunas

As lacunas L-01 a L-14 estão em [01-revisao-do-recurso.md](01-revisao-do-recurso.md#4-lacunas). As que afetam diretamente este plano:

| Lacuna | Efeito no teste |
| --- | --- |
| L-01, L-02, L-03 | O resultado esperado das respostas sobre VA proporcional, participação no plano e VA de estagiário não pode ser confirmado; os casos verificam o texto da base, não a regra real. |
| L-05 | CT-55 (tom) é avaliado contra o prompt atual, não contra o tom de voz oficial. |
| L-07 | CT-26 verifica o horário escrito em `mensagens.ts`, ainda não confirmado. |
| L-09 | CT-13, CT-14, CT-101 e CT-102 seguem a regra implementada (perfil, 30 minutos); a duração ainda depende de confirmação do RH. |
| L-10 | O limite de 500 ms (CT-94) é uma referência da equipe de teste, não um requisito do negócio. |
| L-12 | CT-53 a CT-55 dependem de julgamento; falta critério de aceite. |
| L-13 | CT-40 é exercitado com uma cópia da base em memória, porque nenhum item real é sensível. |

## 7. Riscos

### 7.1 Riscos de produto

Os riscos R-01 a R-12 estão em [01-revisao-do-recurso.md](01-revisao-do-recurso.md#5-riscos-de-produto). Prioridade de teste derivada deles:

| Risco | Condições que o mitigam | Prioridade |
| --- | --- | --- |
| R-01 Resposta errada com confiança | CT-41, CT-43 a CT-47, CT-53 a CT-55 | Alta |
| R-03 Contorno do bloqueio (tratado) | CT-13, CT-14, CT-62, CT-101 a CT-104 | Alta |
| R-05 Exposição de dados | CT-16, CT-48, CT-67, CT-71, CT-89, CT-92 | Alta |
| R-06 Burla | CT-21, CT-33 a CT-35 | Alta |
| R-07 Dependência da Anthropic | CT-45, CT-50, CT-51, CT-95 | Alta |
| R-08 Política da Meta | CT-77, CT-78, CT-96 (um balão por resposta, custo) | Média |
| R-09 Busca lexical | CT-37, CT-44 | Média |
| R-10 Excesso de transbordos | CT-24, CT-28, CT-31, CT-57 a CT-59 | Média |
| R-13 Dado pessoal respondido com item de benefício (tratado) | CT-28, CT-118, CT-121, CT-122 | Alta |

### 7.2 Riscos de projeto

| ID | Risco | Mitigação |
| --- | --- | --- |
| RP-01 | Respostas do RH às lacunas atrasam e os resultados esperados mudam depois da execução | Registrar a versão da base usada em cada execução |
| RP-02 | Gasto com o Claude nos testes manuais | Workspace próprio com limite mensal e orçamento diário |
| RP-03 | Testes manuais de qualidade da IA dependem de um único avaliador | Revisão cruzada por alguém do RH |
| RP-04 | Estado em memória mistura execuções manuais | Reiniciar a API antes de cada bloco de casos manuais |
