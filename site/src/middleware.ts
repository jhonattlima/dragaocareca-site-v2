import { defineMiddleware } from 'astro:middleware';
import { guildOrigin } from './lib/host';

// Drafts stay in the project and open with `astro dev`; a published build answers them with the 404 page.
// (The wiki imports some of them as components, which is unaffected: only the addresses are closed.)
const DRAFTS = /^\/rascunhos(\/|$)/;
// Old addresses of the members' pages, mapped to their place in the Guild app.
const LEGACY: [RegExp, string][] = [
  [/^\/perfil\/?$/, '/ficha'],
  [/^\/perfil\/editar\/?$/, '/ficha/editar'],
  [/^\/perfil\/([^/]+)\/?$/, '/aventureiros/$1'],
  [/^\/filmaocareca\/?$/, '/filmao'],
  [/^\/filmaocareca\/filme\/([^/]+)\/?$/, '/filmao/$1'],
  [/^\/(top5|medalhas|feitos)\/?$/, '/$1'],
  // The admin moved into the app; its old portal page was the whole panel.
  [/^\/admin\/portal\/?$/, '/admin'],
];
const legacy = (path: string) => { const hit = LEGACY.find(([pattern]) => pattern.test(path)); return hit ? path.replace(hit[0], hit[1]) : null; };
// Guild entry points that should share this host; the Taverna root alias is handled just below.
const GUILD_PAGES = /^\/(login|auth|t|admin|tavernav2)(\/|$)/;
// The site's own API routes. Any other /api address is the Guild's (old links and embeds of avatars or covers).
const SITE_API = /^\/api\/(art|health|wiki-scrolls)(\/|$)/;

export const onRequest = defineMiddleware((context, next) => {
  const { url, request } = context;
  const path = url.pathname;
  if (!import.meta.env.DEV && DRAFTS.test(path)) return next('/404');
  const guild = guildOrigin(url);
  const sharedOrigin = guild === url.origin;
  const moved = legacy(path);
  if (moved) return context.redirect(`${guild}${sharedOrigin ? '/membros' : ''}${moved}${url.search}`, 301);
  // Caddy/the local shared-origin proxy owns these routes. Redirecting them to
  // the same URL would loop, and stripping /membros would lose the app prefix.
  if (sharedOrigin) return next();
  // The app used to live under /membros on this domain.
  if (path === '/taverna') return context.redirect('/membros/taverna', 302);
  // /membros is the canonical Guild namespace on this host; Caddy routes it
  // directly to the Guild runtime rather than bouncing to a service hostname.
  if (GUILD_PAGES.test(path)) {
    if (new URL(guild).host === url.host) return next();
    return context.redirect(`${guild}${path}${url.search}`, path === '/login' || path.startsWith('/auth/') ? 302 : 301);
  }
  if (path.startsWith('/api/') && !SITE_API.test(path) && (request.method === 'GET' || request.method === 'HEAD')) return context.redirect(`${guild}${path}${url.search}`, 302);
  return next();
});
