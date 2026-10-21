# agente-ia-rh-backend

API da página de demonstração de um agente de IA de RH (Fastify + TypeScript).

## Requisitos

- Node.js 20 ou superior

## Configuração

```bash
npm install
cp .env.example .env
```

Edite o `.env` conforme necessário. A `ANTHROPIC_API_KEY` é opcional: sem ela, o simulador usa respostas roteirizadas.

## Como rodar

```bash
npm run dev        # desenvolvimento (recarrega ao salvar)
npm run build      # compila para dist/
npm start          # executa a versão compilada
npm run lint       # ESLint
npm run typecheck  # checagem de tipos
```

Verificação: `GET http://127.0.0.1:3333/api/health`

## Endpoints

Todos sob o prefixo `/api`. Os dados ficam em JSON dentro do repositório (`src/data/`) e são validados com zod na carga; a API não sobe se algum arquivo estiver fora do formato. Todos os perfis são fictícios.

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/health` | Verificação de saúde |
| GET | `/perfis` | Perfis de demonstração, sem os dados de confirmação (nascimento e CPF) |
| GET | `/base` | Todos os itens da base de conhecimento e os temas. Com `?perfilId=bruno`, só os itens liberados para aquele perfil (404 se o perfil não existir) |
| GET | `/temas` | Os 9 temas, em ordem, com a situação de cada um |
| POST | `/chat` | Passa a mensagem pela esteira de 8 camadas e devolve a resposta do bot |
| POST | `/chat/reiniciar` | Apaga a sessão: `{ "sessaoId": "..." }` |
| GET | `/alertas` | Alertas de identificação, conduta e burla (em memória, mais recentes primeiro) |
| GET | `/lacunas` | Perguntas que o bot não soube responder (em memória, mais recentes primeiro) |

## Chat (esteira de camadas)

Entrada: `{ perfilId, mensagem, sessaoId? }`. Sem `sessaoId` (ou com um expirado), uma sessão nova é criada; reenvie o `sessaoId` devolvido nas mensagens seguintes. Sessões, alertas e lacunas ficam só em memória (a sessão expira após 2 horas sem uso).

As camadas, em ordem: 1 recepção e controle, 2 identificação, 3 atendimento humano ativo, 4 comandos e mensagens padrão, 5 filtro de segurança, 6 respostas aprovadas, 7 resposta gerada, 8 sem certeza. A resposta traz a camada que resolveu, a `trilha` de cada camada (passou, resolveu ou pulou), o estado da sessão, a confiança (camadas 6 a 8), os itens usados, se houve transbordo e o custo. A camada 7 usa o Claude quando há chave configurada (veja abaixo); sem chave, é roteirizada e `custo.llmUsd` é 0. O campo `llm` diz como a resposta foi gerada: `claude`, `roteirizado`, `fallback` (o Claude falhou ou demorou) ou `orcamento-esgotado`, com o modelo e os tokens quando houve chamada.

Os limiares de similaridade ficam no `.env`: `LIMIAR_APROVADA` (padrão 0.55) e `LIMIAR_GERADA` (padrão 0.25). Os textos fixos do bot ficam todos em `src/esteira/mensagens.ts`.

Exemplo em PowerShell (dados de confirmação do perfil fictício do Bruno):

```powershell
$url = 'http://127.0.0.1:3333/api/chat'
$r = Invoke-RestMethod $url -Method Post -ContentType 'application/json' -Body (@{ perfilId = 'bruno'; mensagem = 'qual o valor do vale?' } | ConvertTo-Json)
$r.respostas   # pede a data de nascimento e os 3 primeiros dígitos do CPF

$r = Invoke-RestMethod $url -Method Post -ContentType 'application/json' -Body (@{ perfilId = 'bruno'; mensagem = '12/03/1990, 123'; sessaoId = $r.sessaoId } | ConvertTo-Json)
$r.respostas   # confirma e já responde a dúvida pendente
$r.camada      # 6
```

## Claude na camada 7

Quando a pergunta fica entre os limiares (parecida com a base, mas sem resposta aprovada exata), a camada 7 envia ao Claude o perfil resumido (sem CPF nem data de nascimento), até 4 trechos da base liberados para o perfil, as últimas 4 trocas e a pergunta. O Claude responde só com base nesses trechos e devolve uma confiança; abaixo de 0.5, a pergunta segue para a camada 8 (sem certeza).

### Criar a chave

1. No [Console da Anthropic](https://platform.claude.com), crie um workspace próprio para este projeto (Settings > Workspaces), para separar o gasto e poder revogar a chave sem afetar outros usos.
2. Dentro desse workspace, crie uma chave em API Keys.
3. Defina o limite de gasto do workspace em Settings > Workspaces > (o workspace) > Limits. Quando o limite é atingido, a API passa a recusar as chamadas e a camada 7 cai automaticamente para o roteirizado.

### Ligar e desligar

- **Ligar:** coloque a chave em `ANTHROPIC_API_KEY` no `.env` e reinicie a API. `GET /api/health` passa a mostrar `"llm": "claude"`, o modelo, o gasto do dia e o orçamento.
- **Desligar:** deixe `ANTHROPIC_API_KEY` vazia e reinicie. Tudo volta a funcionar como na Fase 3.

A chave nunca aparece em log, resposta ou erro, e o `.env` está no `.gitignore`.

### Custo e proteções

- Custo esperado: cerca de **US$ 0,0006 por resposta** com o Claude Haiku 5.5. O custo real de cada chamada vem em `custo.llmUsd`, calculado com o `usage` da resposta e os preços do `.env` (conferidos em 21/10/2026).
- `LLM_ORCAMENTO_DIARIO_USD` (padrão US$ 0,50): o gasto do dia fica em memória e zera à meia-noite de Brasília. Ao atingir o valor, a camada 7 usa o roteirizado até o dia seguinte.
- `LLM_TIMEOUT_MS` e `LLM_LIMITE_POR_MINUTO`: se o Claude demorar, falhar ou o limite for atingido, a resposta sai pelo roteirizado com `llm.modo = "fallback"`.
- O prompt de sistema (`src/esteira/prompt-sistema.ts`) é marcado para cache de prompt.

### Teste manual

Com a chave configurada, `npm run teste:claude` faz 5 perguntas reais do Bruno e da Carla e mostra a resposta, a camada, a confiança, os tokens e o custo de cada uma, além do total. Esse script gasta dinheiro de verdade e não faz parte do `npm test`.

## Testes

```bash
npm test
```
