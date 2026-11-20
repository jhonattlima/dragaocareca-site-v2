// Episodes come from the official Dragão Careca public API, cached in memory so
// the site never waits on it more than once every few minutes.
const API = 'https://api.dragaocareca.com/v1/public';
const LIST_TTL = 10 * 60 * 1000;
const DETAIL_TTL = 60 * 60 * 1000;

type RawEpisode = {
  episodeId: number;
  title: string;
  summary: string;
  pubDate: string;
  guests?: { name?: string }[];
  audioUrl: string;
  coverUrl: string;
  trailerUrl?: string;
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
async function cached<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  try {
    const value = await load();
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (error) {
    // A stale copy is better than an empty page when the API hiccups.
    if (hit) return hit.value as T;
    throw error;
  }
}
async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`Episode API ${response.status}`);
  return response.json() as Promise<T>;
}

function cleanTitle(raw: string, series: Series | null) {
  const parts = raw.split(/\s+\|\s+|\s+-\s+/).map(part => part.trim()).filter(Boolean);
  let rest = parts.filter(part => !/^DC\s*\d+$/i.test(part));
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
  const number = Number(row.title.match(/DC\s*(\d+)/i)?.[1]);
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
    audio: row.audioUrl,
    cover: `/api/art/episode/${row.episodeId}`,
  };
}

export async function listEpisodes(): Promise<Episode[]> {
  return cached('list', LIST_TTL, async () => (await get<RawEpisode[]>('/episodes')).map(normalize).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)));
}

export async function getEpisode(id: number): Promise<EpisodeDetail | null> {
  if (!Number.isInteger(id) || id < 1) return null;
  return cached(`episode:${id}`, DETAIL_TTL, async () => {
    const response = await fetch(`${API}/episodes/${id}`, { signal: AbortSignal.timeout(6000) });
    if (response.status === 404 || response.status === 400) return null;
    if (!response.ok) throw new Error(`Episode API ${response.status}`);
    const row = (await response.json()) as RawDetail;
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

// Remote cover URL for the image route; only numeric ids ever reach the upstream.
export function remoteCover(id: number) {
  return `https://api.dragaocareca.com/media/episodes/${id}/cover_low.webp`;
}

export function formatDate(iso: string, style: 'long' | 'short' = 'long') {
  return new Intl.DateTimeFormat('pt-BR', style === 'long' ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' } : { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
}

export function searchEpisodes(episodes: Episode[], query: string, series?: string) {
  const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = fold(query.trim());
  return episodes.filter(episode => (!series || episode.series?.slug === series) && (!q || fold(`${episode.rawTitle} ${episode.guests.join(' ')} ${episode.number ?? ''}`).includes(q)));
}
