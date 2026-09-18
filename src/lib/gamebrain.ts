import type { Game } from './types';

const BASE = 'https://api.gamebrain.co/v1/games/suggestions';
const TTL_MS = 15 * 60 * 1000;

type Suggestion = {
  id: number;
  year?: number | null;
  name: string;
  genre?: string | null;
  image?: string | null;
  rating?: { mean?: number | null } | null;
};

const cache = new Map<string, { at: number; games: Game[] }>();

export function hasGameBrain(): boolean {
  return Boolean(process.env.GAMEBRAIN_API_KEY?.trim());
}

function fromSuggestion(item: Suggestion): Game | null {
  if (!item?.id || !item.name) return null;
  return {
    id: `gamebrain:${item.id}`,
    name: item.name,
    platforms: ['Outros'],
    year: typeof item.year === 'number' && Number.isFinite(item.year) ? item.year : null,
    image: item.image ?? null,
    rating: typeof item.rating?.mean === 'number' ? item.rating.mean * 5 : null,
    genres: item.genre ? [item.genre] : [],
    source: 'gamebrain',
    gamebrainId: item.id,
  };
}

export async function searchGameBrain(query: string): Promise<Game[]> {
  const key = process.env.GAMEBRAIN_API_KEY?.trim();
  if (!key) return [];

  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];

  const hit = cache.get(needle);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.games;

  const url = `${BASE}?query=${encodeURIComponent(query.trim())}&limit=10`;
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: {
        Accept: 'application/json',
        'x-api-key': key,
        'User-Agent': 'TavernaTop5/1.0 (guild game picker)',
      },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { results?: Suggestion[] };
    const games = (data.results ?? []).map(fromSuggestion).filter((game): game is Game => game !== null);
    cache.set(needle, { at: Date.now(), games });
    if (cache.size > 200) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    return games;
  } catch {
    return [];
  }
}
