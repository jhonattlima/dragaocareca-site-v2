import type { APIRoute } from 'astro';
import { guildApi } from '../../lib/guild-api';

// The scrolls the Guild has found in each place of the wiki. They live in the Guild's database, so this asks
// the Guild's own route (which checks the path) and keeps each answer for a few seconds.
const FRESH_MS = 15_000;
const cache = new Map<string, { body: string; until: number }>();
const json = (body: string) => new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=15' } });

export const GET: APIRoute = async ({ url }) => {
  const path = url.searchParams.get('path') ?? '';
  const hit = cache.get(path);
  if (hit && Date.now() < hit.until) return json(hit.body);
  try {
    const response = await fetch(`${guildApi(url)}/api/wiki-scrolls${path ? `?path=${encodeURIComponent(path)}` : ''}`, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) throw new Error('resposta inesperada');
    const body = JSON.stringify(rows);
    if (cache.size >= 200) cache.clear();
    cache.set(path, { body, until: Date.now() + FRESH_MS });
    return json(body);
  } catch {
    return Response.json([], { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
};
