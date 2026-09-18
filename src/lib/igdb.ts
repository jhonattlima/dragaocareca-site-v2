import type { Game } from './types';
import { uniquePlatforms } from './platforms';

type Token = { value: string; expiresAt: number };

let token: Token | null = null;

type IgdbGame = {
  id: number;
  name: string;
  summary?: string;
  first_release_date?: number;
  aggregated_rating?: number;
  total_rating?: number;
  cover?: { image_id?: string };
  platforms?: Array<{ name?: string }>;
  genres?: Array<{ name?: string }>;
};

function credentials(): { id: string; secret: string } | null {
  const id = process.env.IGDB_CLIENT_ID || process.env.TWITCH_CLIENT_ID;
  const secret = process.env.IGDB_CLIENT_SECRET || process.env.TWITCH_CLIENT_SECRET;
  if (!id || !secret) return null;
  return { id, secret };
}

export function hasIgdb(): boolean {
  return Boolean(credentials());
}

async function accessToken(): Promise<string | null> {
  const creds = credentials();
  if (!creds) return null;
  if (token && Date.now() < token.expiresAt) return token.value;

  try {
    const url = new URL('https://id.twitch.tv/oauth2/token');
    url.searchParams.set('client_id', creds.id);
    url.searchParams.set('client_secret', creds.secret);
    url.searchParams.set('grant_type', 'client_credentials');
    const response = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const data = (await response.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    token = {
      value: data.access_token,
      expiresAt: Date.now() + Math.max(60, (data.expires_in ?? 3600) - 120) * 1000,
    };
    return token.value;
  } catch {
    token = null;
    return null;
  }
}

function coverUrl(imageId?: string): string | null {
  if (!imageId) return null;
  return `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg`;
}

function fromIgdb(item: IgdbGame): Game {
  const year = item.first_release_date
    ? new Date(item.first_release_date * 1000).getUTCFullYear()
    : null;
  const rating = item.aggregated_rating ?? item.total_rating;
  return {
    id: `igdb:${item.id}`,
    name: item.name,
    platforms: uniquePlatforms((item.platforms ?? []).map((platform) => platform.name ?? '').filter(Boolean)),
    year: year && Number.isFinite(year) ? year : null,
    image: coverUrl(item.cover?.image_id),
    rating: typeof rating === 'number' ? Math.round(rating) / 20 : null,
    genres: (item.genres ?? []).map((genre) => genre.name ?? '').filter(Boolean),
    description: item.summary?.slice(0, 400),
    source: 'igdb',
    igdbId: item.id,
  };
}

export async function searchIgdb(query: string): Promise<Game[]> {
  const creds = credentials();
  const bearer = await accessToken();
  if (!creds || !bearer) return [];

  const safe = query.replace(/"/g, '').slice(0, 80);
  const body = [
    `search "${safe}";`,
    'fields name,summary,first_release_date,aggregated_rating,total_rating,cover.image_id,platforms.name,genres.name;',
    'limit 10;',
  ].join(' ');

  try {
    const response = await fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      signal: AbortSignal.timeout(4500),
      headers: {
        Accept: 'application/json',
        'Client-ID': creds.id,
        Authorization: `Bearer ${bearer}`,
      },
      body,
    });
    if (!response.ok) {
      token = null;
      return [];
    }
    const data = (await response.json()) as IgdbGame[];
    return Array.isArray(data) ? data.map(fromIgdb) : [];
  } catch {
    return [];
  }
}
