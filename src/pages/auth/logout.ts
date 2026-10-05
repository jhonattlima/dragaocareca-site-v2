import type { APIRoute } from 'astro';
import { portalClient } from '../../portal/server';
import { sameOrigin } from '../../portal/domain';
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const db = portalClient(context.request, context.cookies);
  if (db) await db.auth.signOut({ scope: 'local' });
  return context.redirect('/guilda', 303);
};
