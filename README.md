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
