import type { APIContext } from 'astro';
import { hostLinks } from '../guild/host';
import { portalSession, privateHeaders } from '../portal/server';

type Context = Pick<APIContext, 'request' | 'cookies' | 'locals' | 'url' | 'redirect'>;

// Arcade games in a closed test, for active admins who know the unlisted address. A visitor goes through the
// door first; any other member gets a plain 404. Returns the refusal, or null when the page may open.
export async function backstageGate(context: Context, slug: string): Promise<Response | null> {
  const { profile } = await portalSession(context.request, context.cookies);
  if (!profile) {
    const { guildBase } = hostLinks(context);
    return context.redirect(`/login?next=${encodeURIComponent(`${guildBase}/bastidores/${slug}`)}`);
  }
  if (profile.role !== 'admin' || profile.status !== 'active') {
    const headers = new Headers({ 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
    privateHeaders(headers);
    return new Response('Not found', { status: 404, headers });
  }
  return null;
}

/** A self-contained game page (audio and art inside one HTML file). */
export async function serveBackstageGame(context: APIContext, slug: string, html: string): Promise<Response> {
  const refused = await backstageGate(context, slug);
  if (refused) return refused;
  const headers = new Headers({ 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'text/html; charset=utf-8' });
  privateHeaders(headers);
  return new Response(html, { headers });
}
