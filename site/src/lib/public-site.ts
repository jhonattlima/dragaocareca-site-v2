import { publicJson, objectValue, stringFields, safeHttpUrl, type PublicAbout, type PublicContact, type PublicSiteConfig,
  type PublicSocial, type PublicContacts, type PublicSupporters } from '../../../compartilhado/public-api.ts';
import { PLATFORMS, type Platform } from '../../../compartilhado/podcast.ts';

type Resources = { about: PublicAbout; contact: PublicContact; 'site-config': PublicSiteConfig; social: PublicSocial; contacts: PublicContacts; supporters: PublicSupporters };
const cache = new Map<string, { until: number; value: unknown }>();
const pending = new Map<string, Promise<unknown>>();

// No replacement values for server-owned content: retain the last valid response
// during an outage, or omit the unavailable section on a cold start.
async function load<K extends keyof Resources>(key: K): Promise<Resources[K] | null> {
  const hit = cache.get(key);
  try {
    const value = await publicJson(`/${key}`, value => decode(key, value));
    cache.set(key, { until: Date.now() + 60_000, value });
    return value;
  } catch {
    const value = hit?.value ?? null;
    cache.set(key, { until: Date.now() + 15_000, value });
    return value as Resources[K] | null;
  } finally { pending.delete(key); }
}
function decode<K extends keyof Resources>(key: K, value: unknown): Resources[K] {
  if (!objectValue(value)) throw new Error(`Invalid public ${key} contract`);
  let valid = false;
  if (key === 'about') valid = stringFields(value, ['title', 'description']);
  if (key === 'contact') valid = stringFields(value, ['email', 'characterSheetsBaseUrl']);
  if (key === 'social') valid = Object.values(value).every(item => typeof item === 'string');
  if (key === 'site-config') valid = stringFields(value, ['email', 'supportersUrl', 'characterSheetsBaseUrl']) && Number.isInteger(value.maxEpisodesPerPage) && Number(value.maxEpisodesPerPage) > 0 && typeof value.transitionTimeMs === 'number' && objectValue(value.disqus) && typeof value.disqus.shortName === 'string';
  if (key === 'supporters') valid = typeof value.supportUrl === 'string' && Array.isArray(value.supporters) && value.supporters.every(item => typeof item === 'string');
  if (key === 'contacts') valid = Array.isArray(value.authors) && value.authors.every(item => objectValue(item) && typeof item.name === 'string' && (item.character === null || typeof item.character === 'string') && objectValue(item.contacts) && Object.values(item.contacts).every(link => typeof link === 'string'));
  if (!valid) throw new Error(`Invalid public ${key} contract`);
  return value as Resources[K];
}
async function resource<K extends keyof Resources>(key: K): Promise<Resources[K] | null> {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value as Resources[K];
  let job = pending.get(key);
  if (!job) {
    job = load(key);
    pending.set(key, job);
  }
  return job as Promise<Resources[K] | null>;
}

export async function getPublicSite() {
  const [about, contact, config, social, contacts, supporters] = await Promise.all([
    resource('about'), resource('contact'), resource('site-config'), resource('social'), resource('contacts'), resource('supporters'),
  ]);
  const keys: Record<string, string> = { x: 'twitter', apple: 'applePodcasts', pocketcasts: 'pocketCast', castbox: 'castBox' };
  const platforms: Platform[] = PLATFORMS.flatMap(platform => {
    const url = safeHttpUrl(social?.[keys[platform.key] ?? platform.key]);
    return url ? [{ ...platform, url }] : [];
  });
  return {
    about, config, social, contacts: contacts?.authors ?? [], supporters: supporters?.supporters ?? [], platforms,
    email: contact?.email ?? config?.email ?? '',
    supportersUrl: safeHttpUrl(supporters?.supportUrl) ?? safeHttpUrl(config?.supportersUrl),
    characterSheetsBaseUrl: safeHttpUrl(contact?.characterSheetsBaseUrl) ?? safeHttpUrl(config?.characterSheetsBaseUrl),
    spotifyUrl: safeHttpUrl(social?.spotify),
  };
}
export const publicSite = getPublicSite;
