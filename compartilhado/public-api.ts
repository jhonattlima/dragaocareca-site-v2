// Consumer-side definitions of the existing admin-api public DTOs. Never import
// backend implementation modules or require new server fields for this site.
export type PublicName = { name: string };
export type PublicReference = PublicName & { links: { label: string; url: string }[] };
export type PublicEpisodeCatalogItem = {
  episodeId: number; title: string; summary: string; pubDate: string;
  guests: PublicName[]; pageUrl: string;
  audioUrl: string | null; coverUrl: string | null; trailerUrl: string | null;
};
export type PublicEpisodeDetail = Omit<PublicEpisodeCatalogItem, 'guests'> & {
  duration: string | null; explicit: 'yes' | 'no'; authors: PublicName[];
  guests: PublicReference[]; citations: string[]; musicCredits: PublicReference[];
  coverCredits: { name: string; member: boolean }[];
  downloadUrl: string | null; youtubeUrl: string | null;
  youtubeEmbedUrl: string | null; spotifyId: string | null; spotifyEmbedUrl: string | null;
};
export type PublicSiteConfig = {
  email: string; supportersUrl: string; characterSheetsBaseUrl: string;
  maxEpisodesPerPage: number; transitionTimeMs: number; disqus: { shortName: string };
};
export type PublicContact = { email: string; characterSheetsBaseUrl: string };
export type PublicAbout = { title: string; description: string };
export type PublicSocial = Record<string, string>;
export type PublicContacts = { authors: { name: string; character: string | null; contacts: Record<string, string> }[] };
export type PublicSupporters = { supportUrl: string; supporters: string[] };

export const PUBLIC_API_BASE = (process.env.EPISODES_API_BASE_URL?.trim() || 'https://api.dragaocareca.com/v1/public').replace(/\/+$/, '');
const base = new URL(PUBLIC_API_BASE);
if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) {
  throw new Error('EPISODES_API_BASE_URL must be an HTTP(S) public API base URL without credentials, query or fragment');
}
export const PUBLIC_MEDIA_ORIGIN = new URL(process.env.EPISODES_MEDIA_ORIGIN || base.origin).origin;
export class PublicApiError extends Error {
  status: number;
  constructor(status: number) { super(`Public API HTTP ${status}`); this.status = status; }
}
export async function publicJson<T>(path: string, decode: (value: unknown) => T): Promise<T> {
  const response = await fetch(`${PUBLIC_API_BASE}${path}`, { signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new PublicApiError(response.status);
  return decode(await response.json());
}
export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

type ObjectValue = Record<string, unknown>;
export const objectValue = (value: unknown): value is ObjectValue => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export const stringFields = (value: ObjectValue, keys: string[]) => keys.every(key => typeof value[key] === 'string');
const names = (value: unknown) => Array.isArray(value) && value.every(item => objectValue(item) && typeof item.name === 'string');
const nullableStrings = (value: ObjectValue, keys: string[]) => keys.every(key => value[key] === null || typeof value[key] === 'string');
const references = (value: unknown) => names(value) && (value as ObjectValue[]).every(item => Array.isArray(item.links) && item.links.every(link => objectValue(link) && stringFields(link, ['label', 'url'])));
export function decodeEpisode(value: unknown, detail: false): PublicEpisodeCatalogItem;
export function decodeEpisode(value: unknown, detail: true): PublicEpisodeDetail;
export function decodeEpisode(value: unknown, detail: boolean): PublicEpisodeCatalogItem | PublicEpisodeDetail {
  if (!objectValue(value) || !Number.isSafeInteger(value.episodeId) || Number(value.episodeId) < 1 ||
      !stringFields(value, ['title', 'summary', 'pubDate', 'pageUrl']) || !Number.isFinite(Date.parse(String(value.pubDate))) ||
      !names(value.guests) || !nullableStrings(value, ['audioUrl', 'coverUrl', 'trailerUrl'])) throw new Error('Invalid public episode contract');
  if (detail && (!nullableStrings(value, ['duration', 'downloadUrl', 'youtubeUrl', 'youtubeEmbedUrl', 'spotifyId', 'spotifyEmbedUrl']) ||
      !['yes', 'no'].includes(String(value.explicit)) || !names(value.authors) || !references(value.guests) || !references(value.musicCredits) ||
      !Array.isArray(value.citations) || !value.citations.every(item => typeof item === 'string') ||
      !Array.isArray(value.coverCredits) || !value.coverCredits.every(item => objectValue(item) && typeof item.name === 'string' && typeof item.member === 'boolean'))) throw new Error('Invalid public episode detail contract');
  return value as PublicEpisodeCatalogItem | PublicEpisodeDetail;
}
export function decodeCatalog(value: unknown): PublicEpisodeCatalogItem[] {
  if (!Array.isArray(value)) throw new Error('Invalid public catalog contract');
  return value.map(item => decodeEpisode(item, false));
}
