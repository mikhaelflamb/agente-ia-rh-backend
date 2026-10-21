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

As camadas, em ordem: 1 recepção e controle, 2 identificação, 3 atendimento humano ativo, 4 comandos e mensagens padrão, 5 filtro de segurança, 6 respostas aprovadas, 7 resposta gerada, 8 sem certeza. A resposta traz a camada que resolveu, a `trilha` de cada camada (passou, resolveu ou pulou), o estado da sessão, a confiança (camadas 6 a 8), os itens usados, se houve transbordo e o custo. Nesta fase a camada 7 é roteirizada (sem IA) e `custo.llmUsd` é sempre 0.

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

## Testes

```bash
npm test
```
