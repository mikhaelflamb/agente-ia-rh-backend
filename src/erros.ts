import type { FastifyError, FastifyInstance } from 'fastify';
import { z } from 'zod';

// Mensagens do zod em português
z.config(z.locales.ptBR());

/** Erro com status HTTP e mensagem que pode ir para o cliente */
export class ErroHttp extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** Valida a entrada com zod; falha com 400 e a mensagem do primeiro campo inválido */
export function validar<T>(schema: z.ZodType<T>, dados: unknown): T {
  const resultado = schema.safeParse(dados ?? {});
  if (resultado.success) return resultado.data;
  const [problema] = resultado.error.issues;
  const campo = problema.path.join('.');
  throw new ErroHttp(400, campo ? `Campo "${campo}": ${problema.message}` : problema.message);
}

// Erros do próprio Fastify que podem ir para o cliente, já traduzidos
const ERROS_FASTIFY: Record<string, string> = {
  FST_ERR_CTP_BODY_TOO_LARGE: 'O corpo da requisição passou do limite de 10 KB.',
  FST_ERR_CTP_INVALID_MEDIA_TYPE: 'Envie o corpo da requisição em JSON.',
  FST_ERR_CTP_EMPTY_JSON_BODY: 'O corpo da requisição em JSON está vazio.',
  FST_ERR_CTP_INVALID_JSON_BODY: 'O corpo da requisição não é um JSON válido.',
};

/** Erros sempre em JSON { erro } em português, sem stack trace nem detalhes internos */
export function registrarTratamentoDeErros(app: FastifyInstance) {
  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ erro: 'Rota não encontrada.' });
  });

  app.setErrorHandler((erro: FastifyError, request, reply) => {
    if (erro instanceof ErroHttp) {
      return reply.code(erro.status).send({ erro: erro.message });
    }
    const traduzido = erro.code ? ERROS_FASTIFY[erro.code] : undefined;
    if (traduzido) {
      return reply.code(erro.statusCode ?? 400).send({ erro: traduzido });
    }
    if (erro instanceof SyntaxError) {
      return reply.code(400).send({ erro: ERROS_FASTIFY.FST_ERR_CTP_INVALID_JSON_BODY });
    }
    request.log.error({ err: erro }, 'Erro não tratado');
    return reply.code(500).send({ erro: 'Erro interno. Tente novamente em instantes.' });
  });
}
