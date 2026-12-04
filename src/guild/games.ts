import { GuildApiError } from "../lib/guild-api.ts";
import { portalClient } from "../portal/server";

// Canonical admin-api daily game protocol: the public view of today's
// play and, once it is over, the XP it paid. The view never carries an answer the member has not reached.
export type GamePlay<View = Record<string, unknown>> = {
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

// Who hands out each game: the art on its page and on the quest board's daily strip. Full-length party art
// is zoomed onto the face; focus is the point the zoom grows from (see .is-bust in the CSS).
export const GAME_ART: Record<
  string,
  { src: string; frame: "is-round" | "is-bust"; focus?: string }
> = {
  palavra: { src: "/site/tiamat-chibi.webp", frame: "is-round" },
  desafio: { src: "/guild/xp-dado.webp", frame: "is-round" },
  trivia: {
    src: "/site/party/kavartu-480.webp",
    frame: "is-bust",
    focus: "30% 54%",
  },
  "quem-disse": {
    src: "/site/party/troah-480.webp",
    frame: "is-bust",
    focus: "52% 8%",
  },
};

export const gameError = (error: unknown) =>
  error instanceof GuildApiError
    ? error.message
    : "A taverna não respondeu agora. Tente de novo em instantes.";
export const gameStatus = (error: unknown) =>
  error instanceof GuildApiError && error.status >= 400 && error.status < 500
    ? error.status
    : 502;

export async function loadGame(
  request: Request,
  key: string,
): Promise<{ play: GamePlay | null; error: string }> {
  const client = portalClient(request);
  if (!client)
    return {
      play: null,
      error: "O acesso de membros ainda não está disponível.",
    };
  try {
    return {
      play: await client.send<GamePlay>(`/games/${encodeURIComponent(key)}`, {
        method: "GET",
      }),
      error: "",
    };
  } catch (error) {
    return { play: null, error: gameError(error) };
  }
}
