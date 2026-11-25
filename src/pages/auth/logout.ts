import type { APIRoute } from 'astro';
import { hostLinks } from '../../guild/host';
import { portalClient, clearAuthCookie } from '../../portal/server';
import { sameOrigin } from '../../portal/domain';
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const client=portalClient(context.request);
  if(client?.token)try{await client.send('/auth/logout',{method:'POST'});}catch{}
  clearAuthCookie(context.cookies,context.url);
  return context.redirect(`${hostLinks(context).siteBase}/`, 303);
};
