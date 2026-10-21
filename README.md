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

## Testes

```bash
npm test
```
