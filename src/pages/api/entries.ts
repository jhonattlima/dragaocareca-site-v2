import type { APIRoute } from 'astro';
import { addEntry, listEntries } from '../../lib/store';
import type { Game, Platform } from '../../lib/types';
import { PLATFORMS } from '../../lib/types';

export const prerender = false;

const MAX_PHOTO = 140_000;

export const GET: APIRoute = async () => {
  const entries = await listEntries();
  return json({ entries });
};

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Pergaminho ilegível.' }, 400);
  }

  const parsed = parseEntry(body);
  if ('error' in parsed) {
    return json({ error: parsed.error }, 400);
  }

  const entry = await addEntry(parsed);
  return json({ entry }, 201);
};

function parseEntry(body: unknown): { name: string; photo?: string | null; games: Game[] } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Dados inválidos.' };
  const data = body as Record<string, unknown>;
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (name.length < 2 || name.length > 42) {
    return { error: 'O nome precisa ter entre 2 e 42 caracteres.' };
  }

  let photo: string | null = null;
  if (typeof data.photo === 'string' && data.photo.length > 0) {
    if (data.photo.length > MAX_PHOTO) return { error: 'A foto ficou grande demais. Tente outra.' };
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(data.photo)) {
      return { error: 'Use uma foto JPEG, PNG ou WebP.' };
    }
    photo = data.photo;
  }

  if (!Array.isArray(data.games) || data.games.length !== 5) {
    return { error: 'Escolha exatamente 5 jogos.' };
  }

  const games: Game[] = [];
  const seen = new Set<string>();
  for (const item of data.games) {
    const game = parseGame(item);
    if (!game) return { error: 'Um dos jogos está incompleto.' };
    const key = game.name.toLowerCase();
    if (seen.has(key)) return { error: 'Não repita o mesmo jogo na lista.' };
    seen.add(key);
    games.push(game);
  }

  return { name, photo, games };
}

function parseGame(item: unknown): Game | null {
  if (!item || typeof item !== 'object') return null;
  const data = item as Record<string, unknown>;
  if (typeof data.id !== 'string' || typeof data.name !== 'string') return null;
  if (!data.id.trim() || !data.name.trim()) return null;

  const platforms = Array.isArray(data.platforms)
    ? data.platforms.filter((value): value is Platform => typeof value === 'string' && (PLATFORMS as readonly string[]).includes(value))
    : [];

  return {
    id: data.id.slice(0, 80),
    name: data.name.trim().slice(0, 120),
    platforms: platforms.length ? platforms : ['Outros'],
    year: typeof data.year === 'number' ? data.year : null,
    image: typeof data.image === 'string' ? data.image.slice(0, 500) : null,
    rating: typeof data.rating === 'number' ? data.rating : null,
    metacritic: typeof data.metacritic === 'number' ? data.metacritic : null,
    genres: Array.isArray(data.genres) ? data.genres.filter((value) => typeof value === 'string').slice(0, 6) : [],
    description: typeof data.description === 'string' ? data.description.slice(0, 400) : undefined,
    source:
      data.source === 'rawg' ||
      data.source === 'steam' ||
      data.source === 'catalog' ||
      data.source === 'igdb' ||
      data.source === 'giantbomb'
        ? data.source
        : 'catalog',
    steamId: typeof data.steamId === 'number' ? data.steamId : undefined,
    rawgId: typeof data.rawgId === 'number' ? data.rawgId : undefined,
    igdbId: typeof data.igdbId === 'number' ? data.igdbId : undefined,
    giantbombId: typeof data.giantbombId === 'number' ? data.giantbombId : undefined,
  };
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
