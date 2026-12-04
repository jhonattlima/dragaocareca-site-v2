// Browser side of the daily games: every move goes through /api/games to admin-api, which validates the latest version and decides it.
export type Play<View> = {
  game: string;
  day: string;
  version: number;
  view: View;
  finished: boolean;
  score: number;
  total: number;
  xp: number;
  last: unknown;
};

export const esc = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

const plays = new Map<string, Play<unknown>>();
const pending = new Map<
  string,
  {
    day: string;
    expectedVersion: number;
    requestId: string;
    move: unknown;
    digest: string;
  }
>();
export async function sendMove<View>(
  game: string,
  move: unknown,
): Promise<Play<View>> {
  const play = plays.get(game);
  if (!play || !Number.isSafeInteger(play.version))
    throw new Error("Recarregue a página para atualizar o jogo.");
  const digest = JSON.stringify(move),
    previous = pending.get(game);
  if (
    previous &&
    (previous.digest !== digest ||
      previous.day !== play.day ||
      previous.expectedVersion !== play.version)
  )
    throw new Error(
      "A jogada anterior ainda não foi confirmada. Tente a mesma jogada novamente ou recarregue a página.",
    );
  const command = previous ?? {
    day: play.day,
    expectedVersion: play.version,
    requestId: crypto.randomUUID(),
    move,
    digest,
  };
  pending.set(game, command);
  let response: Response;
  try {
    response = await fetch(`/api/games/${game}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        day: command.day,
        expectedVersion: command.expectedVersion,
        requestId: command.requestId,
        move: command.move,
      }),
    });
  } catch {
    throw new Error(
      "Sem conexão com a taverna. Tente a mesma jogada novamente: ela não será contada duas vezes.",
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status < 500) pending.delete(game);
    throw new Error(
      data.error ?? "A taverna não respondeu agora. Tente de novo.",
    );
  }
  if (
    data.game !== game ||
    data.day !== play.day ||
    !Number.isSafeInteger(data.version)
  )
    throw new Error(
      "A resposta do jogo não foi confirmada. Recarregue a página.",
    );
  plays.set(game, data);
  pending.delete(game);
  return data as Play<View>;
}

// Mounts a game when its page is shown: on a full load and after each ClientRouter navigation.
export function onGame<View>(
  key: string,
  mount: (root: HTMLElement, play: Play<View>) => void,
) {
  const run = () => {
    const root = document.querySelector<HTMLElement>(`[data-game="${key}"]`);
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = "true";
    const play = JSON.parse(root.dataset.play!) as Play<View>;
    plays.set(key, play);
    pending.delete(key);
    mount(root, play);
  };
  run();
  document.addEventListener("astro:page-load", run);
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
    const h = Math.floor(left / 3600),
      m = Math.floor((left % 3600) / 60),
      s = left % 60;
    element.textContent = `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
    setTimeout(tick, 1000);
  };
  tick();
}

async function share(text: string) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ text });
      return "";
    }
    await navigator.clipboard.writeText(text);
    return "Copiado! É só colar no grupo.";
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError"
      ? ""
      : "Não deu para copiar. Tente de novo.";
  }
}

type Ending = {
  title: string;
  line: string;
  xp: number;
  seal: string;
  shareText?: string;
  questsHref: string;
};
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
      ${ending.shareText ? '<button type="button" class="ga-btn is-teal" data-share>Compartilhar</button>' : ""}
      <a class="ga-btn is-brown" href="${esc(ending.questsHref)}">Voltar ao quadro</a>
    </div>
    <p class="game-end-note" role="status" data-share-note></p>`;
  countdown(element.querySelector<HTMLElement>("[data-countdown]")!);
  const button = element.querySelector<HTMLButtonElement>("[data-share]");
  button?.addEventListener("click", async () => {
    element.querySelector("[data-share-note]")!.textContent = await share(
      ending.shareText!,
    );
  });
}

// A short buzz on phones that support it, for right and wrong answers.
export const buzz = (pattern: number | number[]) => {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
};

// Progress pips for games played in rounds: done ones show right or wrong.
export function renderPips(
  element: HTMLElement,
  total: number,
  results: boolean[],
) {
  element.innerHTML = Array.from({ length: total }, (_, i) => {
    const state =
      i < results.length
        ? results[i]
          ? "is-right"
          : "is-wrong"
        : i === results.length
          ? "is-current"
          : "";
    return `<li class="${state}"><span class="sr-only">${i < results.length ? (results[i] ? "acertou" : "errou") : i === results.length ? "agora" : "depois"}</span></li>`;
  }).join("");
}
