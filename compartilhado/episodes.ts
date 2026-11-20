// Episodes come from the official Dragão Careca public API, cached in memory so
// the site never waits on it more than once every few minutes.
const API = (process.env.EPISODES_API_BASE_URL?.trim() || 'https://api.dragaocareca.com/v1/public').replace(/\/+$/, '');
const apiUrl = new URL(API);
if (!['http:', 'https:'].includes(apiUrl.protocol) || apiUrl.username || apiUrl.password || apiUrl.search || apiUrl.hash) {
  throw new Error('EPISODES_API_BASE_URL must be an HTTP(S) public API base URL without credentials, query or fragment');
}
const MEDIA_ORIGIN = new URL(process.env.EPISODES_MEDIA_ORIGIN || apiUrl.origin).origin;
const LIST_TTL = 60 * 1000;
const DETAIL_TTL = 60 * 1000;

type RawEpisode = {
  episodeId: number;
  title: string;
  summary: string;
  pubDate: string;
  guests?: { name?: string }[];
  audioUrl: string | null;
  coverUrl: string | null;
  trailerUrl?: string | null;
};
type RawDetail = RawEpisode & {
  duration?: string;
  spotifyId?: string;
  spotifyEmbedUrl?: string;
  youtubeUrl?: string;
  youtubeEmbedUrl?: string;
  authors?: { name?: string }[];
  musicCredits?: { name?: string }[];
};

export type Series = { slug: string; name: string; blurb: string; match: RegExp };
export type Episode = {
  id: number;
  number: number | null;
  title: string;
  rawTitle: string;
  series: Series | null;
  summary: string;
  excerpt: string;
  date: string;
  guests: string[];
  audio: string;
  cover: string;
};
export type EpisodeDetail = Episode & {
  duration: string | null;
  spotifyUrl: string | null;
  spotifyEmbed: string | null;
  youtubeUrl: string | null;
  youtubeEmbed: string | null;
  authors: string[];
  music: string[];
};

export const SERIES: Series[] = [
  { slug: 'pergaminhos', name: 'Leitura de Pergaminhos', blurb: 'As mensagens dos teleouvintes, lidas em voz alta e com muito drama.', match: /leitura de pergaminhos/i },
  { slug: 'rapidinhas', name: 'Rapidinhas do Careca', blurb: 'O acampamento é montado e começa a conversa séria. Bem rapidinho.', match: /rapidinhas/i },
  { slug: 'rpg', name: 'Especial de RPG', blurb: 'Campanhas narradas com trilha, efeitos e fones recomendados.', match: /especial de rpg/i },
  { slug: 'indicareca', name: 'Indicareca', blurb: 'O que a guilda anda vendo, jogando, lendo e comendo.', match: /indicareca/i },
  { slug: 'decifrando', name: 'Decifrando', blurb: 'Sonhos, letras de música e outros enigmas da vida.', match: /decifrando/i },
  { slug: 'taverna', name: 'Na Taverna', blurb: 'Hidromel, um copo de leite e os causos do fim do dia.', match: /na taverna/i },
  { slug: 'quest', name: 'Quest', blurb: 'As primeiras missões da guilda, lá no começo da jornada.', match: /quest/i },
];

const cache = new Map<string, { at: number; value: unknown }>();
const pending = new Map<string, Promise<unknown>>();
async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  const active = pending.get(key);
  if (active) return active as Promise<T>;
  const job = (async () => { try {
    const value = await load();
    if (cache.size >= 512) cache.delete(cache.keys().next().value!);
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (error) {
    // A stale copy is better than an empty page when the API hiccups.
    if (hit) return hit.value as T;
    throw error;
  } finally { pending.delete(key); } })();
  pending.set(key, job);
  return job;
}
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`Episode API ${response.status}`);
  return response.json() as Promise<T>;
}

function cleanTitle(raw: string, series: Series | null) {
  const parts = raw.split(/\s+\|\s+|\s+-\s+/).map(part => part.trim()).filter(Boolean);
  let rest = parts.filter(part => !/^DC\s*\d+(?:[.,]\d+)?$/i.test(part));
  if (series && rest.length > 1) rest = rest.filter(part => !series.match.test(part) || part.length > series.name.length + 2);
  let title = rest.join(' — ') || raw;
  if (series) title = title.replace(new RegExp(`^${series.name}\\s*:\\s*`, 'i'), '');
  return title;
}
function excerpt(summary: string) {
  const text = summary
    .replace(/🐉[^\n]*Guilda do Dragão Careca[^\n]*\n?/gi, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^.{0,40}?No episódio de hoje do Dragão Careca\s*:?\s*/i, '');
  return text.length > 220 ? `${text.slice(0, 217).replace(/\s+\S*$/, '')}…` : text;
}
function normalize(row: RawEpisode): Episode {
  const series = SERIES.find(item => item.match.test(row.title)) ?? null;
  const number = Number(row.title.match(/DC\s*(\d+(?:[.,]\d+)?)/i)?.[1]?.replace(',', '.'));
  return {
    id: row.episodeId,
    number: Number.isFinite(number) ? number : null,
    title: cleanTitle(row.title, series),
    rawTitle: row.title,
    series,
    summary: row.summary ?? '',
    excerpt: excerpt(row.summary ?? ''),
    date: row.pubDate,
    guests: (row.guests ?? []).map(guest => guest.name ?? '').filter(Boolean),
    audio: row.audioUrl ?? '',
    cover: `/api/art/episode/${row.episodeId}`,
  };
}

export async function listEpisodes(): Promise<Episode[]> {
  return cached('list', LIST_TTL, async () => (await get<RawEpisode[]>('/episodes')).map(normalize).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)));
}

export async function getEpisode(id: number): Promise<EpisodeDetail | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  return cached(`episode:${id}`, DETAIL_TTL, async () => {
    const row = await rawEpisode(id);
    if (!row) return null;
    return {
      ...normalize(row),
      duration: row.duration && /^\d{2}:\d{2}:\d{2}$/.test(row.duration) ? row.duration.replace(/^00:/, '') : null,
      spotifyUrl: row.spotifyId ? `https://open.spotify.com/episode/${encodeURIComponent(row.spotifyId)}` : null,
      spotifyEmbed: row.spotifyId ? `https://open.spotify.com/embed/episode/${encodeURIComponent(row.spotifyId)}` : null,
      youtubeUrl: row.youtubeUrl?.startsWith('https://www.youtube.com/') ? row.youtubeUrl : null,
      youtubeEmbed: row.youtubeEmbedUrl?.startsWith('https://www.youtube.com/embed/') ? row.youtubeEmbedUrl : null,
      authors: (row.authors ?? []).map(author => author.name ?? '').filter(Boolean),
      music: (row.musicCredits ?? []).map(credit => credit.name ?? '').filter(Boolean),
    };
  });
}

async function rawEpisode(id: number): Promise<RawDetail | null> {
  return cached(`raw:${id}`, DETAIL_TTL, async () => {
    const response = await fetch(`${API}/episodes/${id}`, { signal: AbortSignal.timeout(6000) });
    if (response.status === 404 || response.status === 400) return null;
    if (!response.ok) throw new Error(`Episode API ${response.status}`);
    return response.json() as Promise<RawDetail>;
  });
}

// Use the API's canonical cover rather than reconstructing filenames. The image proxy
// accepts only the configured media origin, never an arbitrary upstream URL.
export async function remoteCover(id: number): Promise<string | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  const row = await rawEpisode(id);
  if (!row?.coverUrl) return null;
  const cover = new URL(row.coverUrl, MEDIA_ORIGIN);
  if (!['http:', 'https:'].includes(cover.protocol) || cover.origin !== MEDIA_ORIGIN || cover.username || cover.password) return null;
  return cover.href;
}

export function formatDate(iso: string, style: 'long' | 'short' = 'long') {
  return new Intl.DateTimeFormat('pt-BR', style === 'long' ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' } : { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
}

export function searchEpisodes(episodes: Episode[], query: string, series?: string) {
  const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = fold(query.trim());
  return episodes.filter(episode => (!series || episode.series?.slug === series) && (!q || fold(`${episode.rawTitle} ${episode.guests.join(' ')} ${episode.number ?? ''}`).includes(q)));
}
