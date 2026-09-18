import type { Game } from './types';
import { uniquePlatforms } from './platforms';

type GiantBombGame = {
  id: number;
  name: string;
  deck?: string | null;
  original_release_date?: string | null;
  image?: { super_url?: string; small_url?: string; thumb_url?: string } | null;
  platforms?: Array<{ name?: string }> | null;
};

export function hasGiantBomb(): boolean {
  return Boolean(process.env.GIANTBOMB_API_KEY);
}

function fromGiantBomb(item: GiantBombGame): Game {
  const year = item.original_release_date ? Number(item.original_release_date.slice(0, 4)) : null;
  return {
    id: `giantbomb:${item.id}`,
    name: item.name,
    platforms: uniquePlatforms((item.platforms ?? []).map((platform) => platform.name ?? '').filter(Boolean)),
    year: year && Number.isFinite(year) ? year : null,
    image: item.image?.small_url || item.image?.super_url || item.image?.thumb_url || null,
    genres: [],
    description: item.deck?.slice(0, 400) ?? undefined,
    source: 'giantbomb',
    giantbombId: item.id,
  };
}

export async function searchGiantBomb(query: string): Promise<Game[]> {
  const key = process.env.GIANTBOMB_API_KEY;
  if (!key) return [];

  const url = new URL('https://www.giantbomb.com/api/search/');
  url.searchParams.set('api_key', key);
  url.searchParams.set('format', 'json');
  url.searchParams.set('query', query);
  url.searchParams.set('resources', 'game');
  url.searchParams.set('limit', '10');
  url.searchParams.set('field_list', 'id,name,deck,original_release_date,image,platforms');

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TavernaTop5/1.0 (guild game picker)',
      },
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { results?: GiantBombGame[] };
    return (data.results ?? []).map(fromGiantBomb);
  } catch {
    return [];
  }
}
