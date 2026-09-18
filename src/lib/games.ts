import type { Game } from './types';
import { searchCatalog } from './catalog';
import { searchGameBrain, hasGameBrain } from './gamebrain';
import { searchGiantBomb, hasGiantBomb } from './giantbomb';
import { searchIgdb, hasIgdb } from './igdb';
import { gameKey, steamHeader, uniquePlatforms } from './platforms';

const RAWG_URL = 'https://api.rawg.io/api/games';
const STEAM_SEARCH = 'https://store.steampowered.com/api/storesearch/';

type RawgGame = {
  id: number;
  name: string;
  released?: string | null;
  background_image?: string | null;
  rating?: number;
  metacritic?: number | null;
  parent_platforms?: Array<{ platform: { name: string } }>;
  genres?: Array<{ name: string }>;
};

type SteamItem = {
  type: string;
  id: number;
  name: string;
  tiny_image?: string;
  platforms?: { windows?: boolean; mac?: boolean; linux?: boolean };
};

function rawgKey(): string | undefined {
  return process.env.RAWG_API_KEY;
}

export function activeSources(): string[] {
  const sources = ['catalog', 'steam'];
  if (hasGameBrain()) sources.push('gamebrain');
  if (hasIgdb()) sources.push('igdb');
  if (hasGiantBomb()) sources.push('giantbomb');
  if (rawgKey()) sources.push('rawg');
  return sources;
}

async function fetchJson<T>(url: string, timeoutMs = 4000): Promise<T | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TavernaTop5/1.0 (guild game picker)',
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function fromRawg(item: RawgGame): Game {
  const year = item.released ? Number(item.released.slice(0, 4)) : null;
  return {
    id: `rawg:${item.id}`,
    name: item.name,
    platforms: uniquePlatforms((item.parent_platforms ?? []).map((entry) => entry.platform.name)),
    year: Number.isFinite(year) ? year : null,
    image: item.background_image ?? null,
    rating: item.rating ?? null,
    metacritic: item.metacritic ?? null,
    genres: (item.genres ?? []).map((genre) => genre.name),
    source: 'rawg',
    rawgId: item.id,
  };
}

function fromSteam(item: SteamItem): Game | null {
  if (/soundtrack|redkit|demo\b|playtest|server|sdk|dedicated server|artwork|trailer/i.test(item.name)) {
    return null;
  }
  const platforms = uniquePlatforms(
    [item.platforms?.windows ? 'PC' : '', item.platforms?.mac ? 'PC' : '', item.platforms?.linux ? 'PC' : ''].filter(
      Boolean,
    ),
  );

  return {
    id: `steam:${item.id}`,
    name: item.name,
    platforms: platforms.length ? platforms : ['PC'],
    image: item.tiny_image || steamHeader(item.id),
    source: 'steam',
    steamId: item.id,
  };
}

function mergeGames(groups: Game[][]): Game[] {
  const map = new Map<string, Game>();

  const score = (game: Game) => {
    let value = 0;
    if (game.source === 'igdb') value += 34;
    if (game.source === 'gamebrain') value += 32;
    if (game.source === 'rawg') value += 30;
    if (game.source === 'giantbomb') value += 28;
    if (game.source === 'catalog') value += 20;
    if (game.image) value += 10;
    if ((game.platforms?.length ?? 0) > 1) value += 5;
    if (game.year) value += 2;
    if (game.description) value += 2;
    return value;
  };

  for (const game of groups.flat()) {
    const key = gameKey(game.name);
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, game);
      continue;
    }
    const winner = score(game) > score(existing) ? game : existing;
    const other = winner === game ? existing : game;
    map.set(key, {
      ...other,
      ...winner,
      platforms: uniquePlatforms([...existing.platforms, ...game.platforms]),
      image: winner.image || other.image,
      year: winner.year ?? other.year,
      steamId: winner.steamId ?? other.steamId,
      rawgId: winner.rawgId ?? other.rawgId,
      igdbId: winner.igdbId ?? other.igdbId,
      giantbombId: winner.giantbombId ?? other.giantbombId,
      gamebrainId: winner.gamebrainId ?? other.gamebrainId,
      description: winner.description || other.description,
    });
  }

  return [...map.values()];
}

async function searchRawg(query: string): Promise<Game[]> {
  const key = rawgKey();
  if (!key) return [];
  const url = `${RAWG_URL}?key=${encodeURIComponent(key)}&search=${encodeURIComponent(query)}&page_size=10&search_precise=true`;
  const data = await fetchJson<{ results?: RawgGame[] }>(url);
  return (data?.results ?? []).map(fromRawg);
}

async function searchSteam(query: string): Promise<Game[]> {
  const url = `${STEAM_SEARCH}?term=${encodeURIComponent(query)}&l=brazilian&cc=BR`;
  const data = await fetchJson<{ items?: SteamItem[] }>(url, 4500);
  return (data?.items ?? [])
    .filter((item) => item.type === 'app')
    .map(fromSteam)
    .filter((item): item is Game => item !== null);
}

export async function searchGames(query: string): Promise<Game[]> {
  const q = query.trim();
  if (q.length < 2) return searchCatalog('', 8);

  const catalog = searchCatalog(q, 10);
  const [gamebrain, igdb, giantbomb, rawg, steam] = await Promise.all([
    searchGameBrain(q),
    searchIgdb(q),
    searchGiantBomb(q),
    searchRawg(q),
    searchSteam(q),
  ]);
  const merged = mergeGames([catalog, gamebrain, igdb, giantbomb, rawg, steam]);

  const needle = q.toLowerCase();
  const relevance = (name: string) => {
    const n = name.toLowerCase();
    if (n === needle) return 100;
    if (n.startsWith(needle) || n.startsWith(`the ${needle}`)) return 90;
    const idx = n.indexOf(needle);
    if (idx >= 0) return Math.max(20, 70 - idx);
    return 0;
  };
  merged.sort((a, b) => {
    const extra = (game: Game) =>
      (game.source === 'catalog' ? 4 : 0) +
      (game.source === 'gamebrain' ? 9 : 0) +
      (game.source === 'igdb' ? 8 : 0) +
      (game.source === 'rawg' ? 6 : 0);
    return relevance(b.name) + extra(b) - (relevance(a.name) + extra(a)) || a.name.localeCompare(b.name, 'pt-BR');
  });

  return merged.slice(0, 12);
}
