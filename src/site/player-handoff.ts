// The site and the Guild live on different domains, so the player's localStorage does not cross over.
// A link between them carries the episode in the URL fragment (never sent to the server):
// #ouvir=<json>, adopted by whichever page opens first on the other side, even the login door.
export type Track = { id: string; audio: string; title: string; number: string; cover: string; href: string };
export const STORE = 'dc-player';
export const RESUME = `${STORE}:resume`;
const KEY = 'ouvir';

export const read = <T,>(key: string, fallback: T): T => { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; } };
export const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } };

const web = (value: unknown, base: string) => { try { const url = new URL(String(value), base); return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : ''; } catch { return ''; } };
// The fragment comes from a link anyone could craft: only plain text and http(s) addresses get through.
export function cleanTrack(value: unknown, base = location.href): Track | null {
  const raw = (value ?? {}) as Record<string, unknown>;
  const track = { id: String(raw.id ?? '').slice(0, 20), audio: web(raw.audio, base), title: String(raw.title ?? '').slice(0, 200), number: String(raw.number ?? '').slice(0, 10), cover: web(raw.cover, base), href: web(raw.href, base) };
  return /^\d+$/.test(track.id) && track.audio ? track : null;
}

export function handoffUrl(href: string, track: Track, time: number, playing: boolean) {
  const url = new URL(href, location.href);
  const absolute = { ...track, cover: web(track.cover, location.href), href: web(track.href, location.href) };
  url.hash = `${KEY}=${encodeURIComponent(JSON.stringify({ track: absolute, t: Math.floor(time), playing }))}`;
  return url.href;
}

export function adoptHandoff() {
  const match = location.hash.match(new RegExp(`^#${KEY}=(.+)$`));
  if (!match) return;
  try {
    const data = JSON.parse(decodeURIComponent(match[1]));
    const track = cleanTrack(data.track);
    if (track) {
      write(STORE, track);
      const progress = read<Record<string, number>>(`${STORE}:progress`, {});
      progress[track.id] = Math.max(0, Number(data.t) || 0);
      write(`${STORE}:progress`, progress);
      write(RESUME, { playing: Boolean(data.playing), at: Date.now() });
    }
  } catch { /* malformed link: ignore it */ }
  history.replaceState(history.state, '', location.pathname + location.search);
}
