import type { FastifyPluginAsync } from 'fastify';
import { buscarPerfil, itens, perfis, temas } from '../data/carregar.js';
import { itensParaPerfil } from '../dominio/filtro.js';
import { ErroHttp } from '../erros.js';
import type { Perfil } from '../dominio/tipos.js';

// Remove os dados de confirmação (nascimento e CPF) antes de expor o perfil
function perfilPublico(perfil: Perfil) {
  if (!perfil.cadastrado) return perfil;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { confirmacao, ...resto } = perfil;
  return resto;
}

// Rotas de leitura da base de conhecimento e dos perfis de demonstração
export const baseRoutes: FastifyPluginAsync = async (app) => {
  app.get('/perfis', async () => perfis.map(perfilPublico));

  app.get('/temas', async () => temas);

  app.get<{ Querystring: { perfilId?: string } }>('/base', async (request) => {
    const { perfilId } = request.query;
    if (perfilId === undefined) return { itens, temas };

    const perfil = buscarPerfil(perfilId);
    if (!perfil) throw new ErroHttp(404, `Perfil "${perfilId}" não encontrado.`);

    return { itens: itensParaPerfil(perfil, itens), temas };
  });
};
