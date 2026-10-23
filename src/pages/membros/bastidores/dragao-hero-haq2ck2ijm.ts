import type { APIRoute } from 'astro';
import { hostLinks } from '../../../guild/host';
import { portalSession, privateHeaders } from '../../../portal/server';
import game from '../../../arcade/dragao-hero.html?raw';

// Dragão Hero in a closed test: one self-contained page (audio and art inside) for active admins who know
// this unlisted address. A visitor goes through the door first; any other member gets a plain 404.
export const GET: APIRoute = async context => {
  const { profile } = await portalSession(context.request, context.cookies);
  if (!profile) {
    const { guildBase } = hostLinks(context);
    return context.redirect(`/login?next=${encodeURIComponent(`${guildBase}/bastidores/dragao-hero-haq2ck2ijm`)}`);
  }
  const headers = new Headers({ 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
  privateHeaders(headers);
  if (profile.role !== 'admin' || profile.status !== 'active') return new Response('Not found', { status: 404, headers });
  headers.set('Content-Type', 'text/html; charset=utf-8');
  return new Response(game, { headers });
};
