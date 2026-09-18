import type { APIRoute } from 'astro';
import { activeSources, searchGames } from '../../lib/games';

export const prerender = false;

const hits = new Map<string, number[]>();

function limited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 40;
}

export const GET: APIRoute = async ({ url, clientAddress }) => {
  if (limited(clientAddress || 'anon')) {
    return json({ error: 'Muitas buscas seguidas. Espere um instante.' }, 429);
  }

  const q = url.searchParams.get('q')?.trim() ?? '';
  if (q.length > 80) {
    return json({ error: 'Busca longa demais.' }, 400);
  }

  const results = await searchGames(q);
  return json({ results, source: activeSources().join('+') });
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
