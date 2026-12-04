import { normalizeFilmDto } from '../portal/film-dto';
import { portalClient } from '../portal/server';
import { gameError } from './games';

// Canonical admin-api contract for the Filmão: the shelf of films and each
// film's room. Messages are pinned to a point of the film ("antes", a minute "durante", or "depois").
export type Phase = 'antes' | 'durante' | 'depois';
export type Person = { name: string; character: string; avatar: string; emblem: string; role: string };
export type Provider = { name: string; logo: string };
export type FilmCard = {
  id: string; slug: string; title: string; year: number; poster: string; backdrop: string; synopsis: string; tagline: string;
  runtime: number; genres: string[]; director: string[]; cast: string[];
  status: 'proximo' | 'em_andamento' | 'encerrado' | string; deadline: string; discussion: string; since: string;
  pickedBy: string; pitch: string; picker: Person | null;
  watch: { link: string; providers: { stream?: Provider[]; free?: Provider[]; rent?: Provider[]; buy?: Provider[] } } | null;
  average: number | null; ratings: number;
};
export type ShelfFilm = FilmCard & { talk: number; fresh: number; me: { minute: number; finished: boolean; visited: boolean } | null; rated: boolean };
export type Shelf = { films: ShelfFilm[]; tmdb: boolean };
export type Message = {
  id: string; by: string; body: string; removed: boolean; phase: Phase; moment: number; reply: string;
  guilder: boolean; reactions: Record<string, number>; picked: string[]; at: string;
};
export type Verdict = { by: string; rating: number; comment: string; at: string };
export type Room = {
  version: string; same?: false;
  film: FilmCard & { people: Record<string, Person | null> };
  messages: Message[]; verdicts: Verdict[]; reactions: string[];
  open: Record<Phase, boolean>;
  me: { id: string; canTalk: boolean; canRate: boolean; isAdmin: boolean; minute: number; finished: boolean; seen: string };
};

async function ask<T>(request: Request, path: string): Promise<{ data: T | null; error: string }> {
  const client = portalClient(request);
  if (!client) return { data: null, error: 'O acesso de membros ainda não está disponível.' };
  try { return { data: normalizeFilmDto(await client.send<T>(path, { method: 'GET' })), error: '' }; }
  catch (error) { return { data: null, error: gameError(error) }; }
}
export const loadShelf = (request: Request) => ask<Shelf>(request, '/film-club');
export const loadRoom = (request: Request, slug: string) => ask<Room>(request, `/film-club/${encodeURIComponent(slug)}?visit=1`);

// Session numbers follow the order the sessions were created in: the first film the table watched is nº 1.
export function sessionNumbers(films: Pick<FilmCard, 'id' | 'since'>[]) {
  return new Map([...films].sort((a, b) => a.since.localeCompare(b.since)).map((film, i) => [film.id, i + 1]));
}

export const runtimeLabel = (minutes: number) => (!minutes ? '' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`);
export const ratingLabel = (value: number | null) => (value === null ? '—' : value.toFixed(1).replace('.', ','));
export const dateLabel = (date: string) => (date ? date.slice(0, 10).split('-').reverse().slice(0, 2).join('/') : '');
export const STATUS_LABEL: Record<string, string> = { em_andamento: 'Em cartaz', proximo: 'Em breve', encerrado: 'Já passou pela mesa' };
// Where to look when TMDB has nothing (or no key is set): JustWatch's search for the title.
export const justWatchSearch = (title: string) => `https://www.justwatch.com/br/busca?q=${encodeURIComponent(title)}`;

export function rankFilms<T extends Pick<FilmCard, 'title' | 'average' | 'ratings'>>(films: T[]): T[] {
  return films.filter(film => film.average !== null && film.ratings >= 3).sort((a,b) => b.average! - a.average! || b.ratings - a.ratings || a.title.localeCompare(b.title, 'pt-BR'));
}
