import type { APIRoute } from 'astro';
import { hostLinks } from '../../guild/host';
import { clearAuthCookie } from '../../portal/server';
import { sameOrigin } from '../../portal/domain';
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  clearAuthCookie(context.cookies);
  return context.redirect(`${hostLinks(context).siteBase}/`, 303);
};
