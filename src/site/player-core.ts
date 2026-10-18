// The podcast player shared by the site's bottom bar and the Guild's floating pill. Both render the same
// data-pl-* hooks; the element is kept alive by transition:persist, so this runs once per page load.
import { RESUME, STORE, adoptHandoff, cleanTrack, handoffUrl, read, write, type Track } from './player-handoff';

const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.8];
// Within this window after leaving a page mid-episode, the next page picks up playing (if the browser lets it).
const RESUME_WINDOW = 30_000;

adoptHandoff();
const root = document.querySelector<HTMLElement>('[data-player]')!;
// The pill stays on screen with nothing loaded (it is also the way in to search); the site bar hides.
const always = root.hasAttribute('data-player-always');
const handoff = root.dataset.handoff ?? '';
const audio = root.querySelector('audio')!;
const seek = root.querySelector<HTMLInputElement>('[data-pl-seek]')!;
const time = root.querySelector<HTMLElement>('[data-pl-time]')!;
const duration = root.querySelector<HTMLElement>('[data-pl-duration]')!;
const speed = root.querySelector<HTMLButtonElement>('[data-pl-speed]')!;
const toggle = root.querySelector<HTMLButtonElement>('[data-pl-toggle]')!;
const cover = root.querySelector<HTMLImageElement>('[data-pl-cover]')!;
const number = root.querySelector<HTMLElement>('[data-pl-number]')!;
const title = root.querySelector<HTMLElement>('[data-pl-title]')!;
const idle = { cover: cover.getAttribute('src') ?? '', number: number.textContent ?? '', title: title.textContent ?? '' };
let track: Track | null = null;
let seeking = false;
let lastSave = 0;

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '--:--';
  const s = Math.floor(seconds % 60), m = Math.floor(seconds / 60) % 60, h = Math.floor(seconds / 3600);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`;
};

export function syncButtons() {
  document.querySelectorAll<HTMLButtonElement>('[data-play]').forEach(button => {
    const active = !!track && button.dataset.play === track.id;
    const playing = active && !audio.paused;
    button.classList.toggle('is-active', active);
    button.classList.toggle('is-playing', playing);
    button.setAttribute('aria-pressed', String(playing));
    const label = button.querySelector<HTMLElement>('[data-play-label]');
    if (label) label.textContent = playing ? 'Pausar' : active ? 'Continuar' : (label.dataset.idle ?? '');
  });
  root.classList.toggle('is-playing', !audio.paused);
  root.classList.toggle('has-track', !!track);
  toggle.setAttribute('aria-label', !track ? 'Escolher um episódio' : audio.paused ? 'Tocar' : 'Pausar');
}

function load(next: Track, autoplay: boolean) {
  track = next;
  root.hidden = false;
  if (!always) document.body.classList.add('has-player');
  audio.src = next.audio;
  audio.playbackRate = read(`${STORE}:speed`, 1);
  speed.textContent = `${audio.playbackRate.toString().replace('.', ',')}×`;
  cover.src = next.cover || idle.cover;
  number.textContent = next.number ? `DC ${next.number}` : 'Dragão Careca';
  title.textContent = next.title;
  root.querySelectorAll<HTMLAnchorElement>('[data-pl-link]').forEach(link => { link.href = next.href; });
  const resume = read<Record<string, number>>(`${STORE}:progress`, {})[next.id] ?? 0;
  audio.addEventListener('loadedmetadata', () => { if (resume > 5 && resume < audio.duration - 10) audio.currentTime = resume; }, { once: true });
  // A browser may refuse to start sound without a tap on this page (iPhone always does): it then waits, paused.
  if (autoplay) audio.play().catch(() => syncButtons());
  else audio.load();
  write(STORE, next);
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: next.title, artist: 'Dragão Careca', album: next.number ? `DC ${next.number}` : 'Podcast', artwork: next.cover ? [{ src: next.cover, sizes: '480x480', type: 'image/webp' }] : [] });
  }
  syncButtons();
}

function unload() {
  saveProgress(true);
  audio.pause();
  audio.removeAttribute('src');
  track = null;
  if (always) {
    cover.src = idle.cover; number.textContent = idle.number; title.textContent = idle.title;
  } else {
    root.hidden = true;
    document.body.classList.remove('has-player');
  }
  try { localStorage.removeItem(STORE); } catch { /* storage unavailable */ }
  root.dispatchEvent(new CustomEvent('player:closed'));
  syncButtons();
}

function saveProgress(force = false) {
  // Until the episode has loaded, currentTime is 0: saving it would wipe the point to resume from.
  if (!track || audio.readyState < HTMLMediaElement.HAVE_METADATA || (!force && Date.now() - lastSave < 4000)) return;
  lastSave = Date.now();
  const progress = read<Record<string, number>>(`${STORE}:progress`, {});
  progress[track.id] = audio.currentTime;
  const ids = Object.keys(progress);
  if (ids.length > 60) delete progress[ids[0]];
  write(`${STORE}:progress`, progress);
}

document.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('[data-play]');
  if (!button) return;
  event.preventDefault();
  const data = button.dataset;
  if (track && data.play === track.id) { audio.paused ? audio.play() : audio.pause(); return; }
  const next = cleanTrack({ id: data.play, audio: data.audio, title: data.title, number: data.number, cover: data.cover, href: data.href ?? '/podcast' });
  if (next) load(next, true);
});
// Crossing to the other domain (site ↔ Guild): the link takes the episode, the minute and whether it was playing.
document.addEventListener('click', event => {
  if (!handoff || !track) return;
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href]');
  if (!link) return;
  let url: URL;
  try { url = new URL(link.href, location.href); } catch { return; }
  if (url.origin !== handoff) return;
  saveProgress(true);
  link.href = handoffUrl(link.href, track, audio.currentTime, !audio.paused);
}, true);

toggle.addEventListener('click', () => {
  if (!track) { root.dispatchEvent(new CustomEvent('player:browse')); return; }
  audio.paused ? audio.play().catch(() => syncButtons()) : audio.pause();
});
root.querySelectorAll<HTMLButtonElement>('[data-pl-skip]').forEach(button => button.addEventListener('click', () => { audio.currentTime = Math.max(0, Math.min(audio.duration || Infinity, audio.currentTime + Number(button.dataset.plSkip))); }));
speed.addEventListener('click', () => {
  const next = SPEEDS[(SPEEDS.indexOf(audio.playbackRate) + 1) % SPEEDS.length];
  audio.playbackRate = next;
  speed.textContent = `${next.toString().replace('.', ',')}×`;
  write(`${STORE}:speed`, next);
});
root.querySelector('[data-pl-close]')!.addEventListener('click', unload);
seek.addEventListener('input', () => { seeking = true; time.textContent = clock((Number(seek.value) / 1000) * audio.duration); });
seek.addEventListener('change', () => { if (Number.isFinite(audio.duration)) audio.currentTime = (Number(seek.value) / 1000) * audio.duration; seeking = false; });
audio.addEventListener('timeupdate', () => {
  if (!seeking && audio.duration) { seek.value = String(Math.round((audio.currentTime / audio.duration) * 1000)); time.textContent = clock(audio.currentTime); }
  seek.style.setProperty('--progress', `${(Number(seek.value) / 10).toFixed(1)}%`);
  saveProgress();
});
audio.addEventListener('loadedmetadata', () => { duration.textContent = clock(audio.duration); });
['play', 'pause', 'ended'].forEach(name => audio.addEventListener(name, () => { saveProgress(true); syncButtons(); }));
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('seekbackward', () => { audio.currentTime -= 15; });
  navigator.mediaSession.setActionHandler('seekforward', () => { audio.currentTime += 30; });
}
// A full page load (a form that reloads, a link to the other domain) remembers whether the episode was playing.
window.addEventListener('pagehide', () => { saveProgress(true); if (track) write(RESUME, { playing: !audio.paused, at: Date.now() }); });
document.addEventListener('astro:after-swap', () => {
  // Without a domain of its own the Guild shares the site's: moving between them swaps one player for the
  // other, so start the new page fresh (it picks the episode up, playing).
  if (document.querySelector('[data-player]') !== root) { window.dispatchEvent(new Event('pagehide')); location.reload(); return; }
  if (track && !always) document.body.classList.add('has-player');
  syncButtons();
});

// Bring back the last episode: playing if the previous page was mid-episode a moment ago, paused otherwise.
const last = cleanTrack(read<unknown>(STORE, null));
const resume = read<{ playing?: boolean; at?: number } | null>(RESUME, null);
try { localStorage.removeItem(RESUME); } catch { /* storage unavailable */ }
if (last) load(last, Boolean(resume?.playing) && Date.now() - Number(resume?.at ?? 0) < RESUME_WINDOW);
else syncButtons();
