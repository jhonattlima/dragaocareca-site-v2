import { defineMiddleware } from 'astro:middleware';
import { sameOrigin } from './portal/domain';
import { privateHeaders } from './portal/server';
import { guildLinks } from './guild/host';

// Historical member-app URLs remain aliases on the same Site V2 origin.
const LEGACY: [RegExp, string][] = [
  [/^\/guilda\/?$/, '/membros/'],
  [/^\/guilda\/(.+)$/, '/membros/$1'],
  [/^\/perfil\/?$/, '/membros/ficha'],
  [/^\/perfil\/editar\/?$/, '/membros/ficha/editar'],
  [/^\/perfil\/([^/]+)\/?$/, '/membros/aventureiros/$1'],
  [/^\/filmaocareca\/?$/, '/membros/filmao'],
  [/^\/filmaocareca\/filme\/([^/]+)\/?$/, '/membros/filmao/$1'],
  [/^\/(top5|medalhas|feitos)\/?$/, '/membros/$1'],
  [/^\/admin(?:\/portal)?\/?$/, '/membros/admin'],
  [/^\/taverna\/?$/, '/membros/taverna'],
];

const legacy = (path: string) => {
  const match = LEGACY.find(([pattern]) => pattern.test(path));
  return match ? path.replace(match[0], match[1]) : null;
};
const DRAFTS = /^\/rascunhos(\/|$)/;

export const onRequest = defineMiddleware(async (context, next) => {
  const { url, request } = context;
  const path = url.pathname;
  const protectedMutation = path === '/api/entries' || path.startsWith('/api/admin/') || path.startsWith('/api/portal/') || path.startsWith('/auth/');

  context.locals.guild = guildLinks(url);

  if (!import.meta.env.DEV && DRAFTS.test(path)) return next('/404');
  if (protectedMutation && !['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !sameOrigin(request)) {
    return new Response(JSON.stringify({ error: 'Origem inválida.' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const moved = legacy(path);
  if (moved && moved !== path) return context.redirect(`${moved}${url.search}`, 301);

  let response: Response;
  if (/^\/(membros|login|admin|t)(\/|$)/.test(path) || protectedMutation) {
    response = await next();
    privateHeaders(response.headers);
    return response;
  }
  return next();
});
