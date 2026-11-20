import { defineMiddleware } from 'astro:middleware';
import { sameOrigin } from './portal/domain';
import { privateHeaders } from './portal/server';
import { GUILD_PREFIX, guildLinks, siteOrigin } from './guild/host';

// Shared by both hosts: the door, auth, APIs, share pages and Astro's own endpoints.
const SHARED = /^\/(login|auth|api|t|_)(\/|$)/;
// The public site's pages. They live in the site's own app (site/) and are sent there from here.
const SITE_PAGES = /^\/(guilda|podcast|personagens|wiki)(\/|$)/;
// Drafts stay in the project and open with `astro dev`; a published build answers them with the 404 page.
// (The wiki imports some of them as components, which is unaffected: only the addresses are closed.)
const DRAFTS = /^\/rascunhos(\/|$)/;
const inApp = (path: string) => path === GUILD_PREFIX || path.startsWith(`${GUILD_PREFIX}/`);
// Old addresses of the members' pages, mapped to their place inside the app. Done here rather than in
// astro.config's redirects so the Guild host, where /top5 or /medalhas are the app's own pages, is left alone.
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

export const onRequest = defineMiddleware(async (context, next) => {
  const { url } = context;
  const path = url.pathname;
  const protectedMutation = path === '/api/entries' || path.startsWith('/api/admin/') || path.startsWith('/api/portal/') || path.startsWith('/auth/');
  if (protectedMutation && !['GET','HEAD','OPTIONS'].includes(context.request.method) && !sameOrigin(context.request)) {
    return new Response(JSON.stringify({error:'Origem inválida.'}),{status:403,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
  }

  const guild = guildLinks(url);
  context.locals.guild = guild;
  if (!import.meta.env.DEV && DRAFTS.test(path)) return next('/404');
  let response: Response;
  if (guild.onGuild) {
    // On the Guild host the app answers at the root: /ficha is /membros/ficha inside the project.
    if (inApp(path)) return context.redirect(`${path.slice(GUILD_PREFIX.length) || '/'}${url.search}`, 301);
    if (SITE_PAGES.test(path)) return context.redirect(`${guild.siteBase}${path}${url.search}`, 301);
    const moved = legacy(path);
    if (moved && moved !== path) return context.redirect(`${moved}${url.search}`, 301);
    response = SHARED.test(path) ? await next() : await next(`${GUILD_PREFIX}${path === '/' ? '' : path}${url.search}`);
    privateHeaders(response.headers);
    return response;
  }
  const moved = legacy(path);
  if (moved) return context.redirect(`${guild.guildBase}${moved}${url.search}`, 301);
  // The admin lives in the Guild app now (at /admin on its host).
  if (/^\/admin(\/|$)/.test(path)) return context.redirect(`${guild.guildBase}${path}${url.search}`, 301);
  if (guild.guildBase.startsWith('http')) {
    // The public site sends anything of the Guild's to its own host.
    if (inApp(path)) return context.redirect(`${guild.guildBase}${path.slice(GUILD_PREFIX.length) || '/'}${url.search}`, 301);
    if (path === '/login') return context.redirect(`${guild.guildLogin}${url.search}`, 302);
  }
  // Any other host: since the public site became its own deploy, this app only answers here when the Guild has
  // no address of its own (tests on 127.0.0.1) or when a domain of the site still points at this app.
  if (path === '/' || SITE_PAGES.test(path)) {
    const site = siteOrigin(url);
    if (site && new URL(site).host !== url.host) return context.redirect(`${site}${path}${url.search}`, 302);
    if (path === '/') return context.redirect(`${guild.guildBase}/`, 302);
  }
  response = await next();
  if (protectedMutation || /^\/(membros|login|admin|t)(\/|$)/.test(path)) privateHeaders(response.headers);
  return response;
});
