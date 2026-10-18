// Browser side of the daily games: every move goes through /api/games to PocketBase, which decides it.
export type Play<View> = { game: string; day: string; view: View; finished: boolean; score: number; total: number; xp: number; last: unknown };

export const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function sendMove<View>(game: string, move: unknown): Promise<Play<View>> {
  let response: Response;
  try {
    response = await fetch(`/api/games/${game}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ move }) });
  } catch {
    throw new Error('Sem conexão com a taverna. Confira a internet e tente de novo.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'A taverna não respondeu agora. Tente de novo.');
  return data as Play<View>;
}

// Mounts a game when its page is shown: on a full load and after each ClientRouter navigation.
export function onGame<View>(key: string, mount: (root: HTMLElement, play: Play<View>) => void) {
  const run = () => {
    const root = document.querySelector<HTMLElement>(`[data-game="${key}"]`);
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = 'true';
    mount(root, JSON.parse(root.dataset.play!) as Play<View>);
  };
  run();
  document.addEventListener('astro:page-load', run);
}

// The next puzzle arrives at midnight in Brasília (03:00 UTC).
function untilNext() {
  const now = Date.now();
  const next = new Date(now - 3 * 3600000);
  next.setUTCHours(24, 0, 0, 0);
  return next.getTime() + 3 * 3600000 - now;
}
function countdown(element: HTMLElement) {
  const tick = () => {
    if (!element.isConnected) return;
    const left = Math.max(0, Math.floor(untilNext() / 1000));
    const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
    element.textContent = `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
    setTimeout(tick, 1000);
  };
  tick();
}

async function share(text: string) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return ''; }
    await navigator.clipboard.writeText(text);
    return 'Copiado! É só colar no grupo.';
  } catch (error) {
    return error instanceof DOMException && error.name === 'AbortError' ? '' : 'Não deu para copiar. Tente de novo.';
  }
}

type Ending = { title: string; line: string; xp: number; seal: string; shareText?: string; questsHref: string };
// The closing card every game shows: the result, the XP it paid, the time to the next one and a way to brag.
export function renderEnding(element: HTMLElement, ending: Ending) {
  element.hidden = false;
  element.innerHTML = `
    <div class="game-end-seal" aria-hidden="true">${esc(ending.seal)}</div>
    <h2>${esc(ending.title)}</h2>
    <p>${esc(ending.line)}</p>
    <p class="game-end-xp"><strong>+${ending.xp} XP</strong> para a sua conta</p>
    <p class="game-end-next">Novo desafio em <b data-countdown></b></p>
    <div class="game-end-actions">
      ${ending.shareText ? '<button type="button" class="ga-btn is-teal" data-share>Compartilhar</button>' : ''}
      <a class="ga-btn is-brown" href="${esc(ending.questsHref)}">Voltar ao quadro</a>
    </div>
    <p class="game-end-note" role="status" data-share-note></p>`;
  countdown(element.querySelector<HTMLElement>('[data-countdown]')!);
  const button = element.querySelector<HTMLButtonElement>('[data-share]');
  button?.addEventListener('click', async () => { element.querySelector('[data-share-note]')!.textContent = await share(ending.shareText!); });
}

// A short buzz on phones that support it, for right and wrong answers.
export const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* not supported */ } };

// Progress pips for games played in rounds: done ones show right or wrong.
export function renderPips(element: HTMLElement, total: number, results: boolean[]) {
  element.innerHTML = Array.from({ length: total }, (_, i) => {
    const state = i < results.length ? (results[i] ? 'is-right' : 'is-wrong') : i === results.length ? 'is-current' : '';
    return `<li class="${state}"><span class="sr-only">${i < results.length ? (results[i] ? 'acertou' : 'errou') : i === results.length ? 'agora' : 'depois'}</span></li>`;
  }).join('');
}
