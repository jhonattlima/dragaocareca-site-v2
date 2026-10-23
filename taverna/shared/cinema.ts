// The cinema's screen: a YouTube video that everyone in the cinema watches at the same point. Whoever
// stands by the screen picks the video, pauses, plays, skips and turns it off; the room server keeps
// where the film is.

// What the screen shows. `offset` is how far into the video it was when the server sent it, in seconds.
export type Screening = { videoId: string; playing: boolean; offset: number };
export const SCREEN_ACTIONS = ['play', 'pause', 'back', 'forward', 'stop'] as const;
export type ScreenAction = (typeof SCREEN_ACTIONS)[number];
export const SKIP_SECONDS = 15;

// The video id in a YouTube link (watch, youtu.be, embed, shorts or live) or on its own.
export function youtubeId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const id = host === 'youtu.be' ? url.pathname.slice(1)
    : host === 'youtube.com' || host === 'youtube-nocookie.com' ? (url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1])
    : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
