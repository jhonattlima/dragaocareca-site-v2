import { defineMiddleware } from 'astro:middleware';
import { sameOrigin } from './portal/domain';
import { privateHeaders } from './portal/server';
export const onRequest = defineMiddleware(async (context, next) => {
  const path = context.url.pathname;
  const protectedMutation = path.startsWith('/api/admin/') || path.startsWith('/api/portal/') || path.startsWith('/auth/');
  if (protectedMutation && !['GET','HEAD','OPTIONS'].includes(context.request.method) && !sameOrigin(context.request)) {
    return new Response(JSON.stringify({error:'Origem inválida.'}),{status:403,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  }
  const response = await next();
  if (protectedMutation || /^\/(guilda|perfil|login|medalhas|feitos|filmaocareca|admin)(\/|$)/.test(path)) privateHeaders(response.headers);
  return response;
});
