import type { APIRoute } from 'astro';
import { portalClient } from '../../../portal/server';
import { sameOrigin } from '../../../portal/domain';
import { gameError, gameStatus } from '../../../guild/games';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
const path = (slug: string | undefined) => `/api/dc/filmao/${encodeURIComponent(slug ?? '')}`;

// A film's conversation, forwarded with the member's token to PocketBase. GET with ?v= asks "anything new?"
// (the page polls it while open); POST says, reacts, removes or moves the member's bookmark.
export const GET: APIRoute = async context => {
  const client = portalClient(context.request);
  if (!client?.authStore.isValid) return json({ error: 'Sua sessão terminou. Entre de novo.' }, 401);
  const version = context.url.searchParams.get('v') ?? '';
  try {
    return json(await client.send(`${path(context.params.slug)}?v=${encodeURIComponent(version)}`, { method: 'GET' }));
  } catch (error) {
    return json({ error: gameError(error) }, gameStatus(error));
  }
};

export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return json({ error: 'Origem inválida.' }, 403);
  const client = portalClient(context.request);
  if (!client?.authStore.isValid) return json({ error: 'Sua sessão terminou. Entre de novo.' }, 401);
  let body: Record<string, unknown>;
  try { body = await context.request.json(); } catch { return json({ error: 'Pedido inválido.' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Pedido inválido.' }, 400);
  const pick = ['action', 'body', 'phase', 'moment', 'reply_to', 'emoji', 'id', 'minute', 'finished'];
  try {
    return json(await client.send(path(context.params.slug), { method: 'POST', body: Object.fromEntries(pick.filter(key => key in body).map(key => [key, body[key]])) }));
  } catch (error) {
    return json({ error: gameError(error) }, gameStatus(error));
  }
};
