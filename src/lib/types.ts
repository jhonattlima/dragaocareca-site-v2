export const PLATFORMS = ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile', 'Outros'] as const;

export type Platform = (typeof PLATFORMS)[number];

export interface Game {
  id: string;
  name: string;
  platforms: Platform[];
  year?: number | null;
  image?: string | null;
  rating?: number | null;
  metacritic?: number | null;
  genres?: string[];
  description?: string;
  source: 'rawg' | 'steam' | 'catalog' | 'igdb' | 'giantbomb' | 'gamebrain' | 'custom';
  steamId?: number;
  rawgId?: number;
  igdbId?: number;
  giantbombId?: number;
  gamebrainId?: number;
}

export interface MemberEntry {
  id: string;
  name: string;
  photo?: string | null;
  games: Game[];
  createdAt: string;
}

export interface RankedGame {
  game: Game;
  mentions: number;
  score: number;
  voters: Array<{
    id: string;
    name: string;
    photo?: string | null;
    position: number;
  }>;
}
