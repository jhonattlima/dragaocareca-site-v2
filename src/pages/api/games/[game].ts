import type { APIRoute } from "astro";
import { portalClient } from "../../../portal/server";
import { sameOrigin } from "../../../portal/domain";
import { findQuest } from "../../../guild/quests";
import { gameError, gameStatus } from "../../../guild/games";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
    },
  });

// A move in a daily game: forwarded with the member's token to admin-api, which validates versions and credits XP atomically.
export const POST: APIRoute = async (context) => {
  if (!sameOrigin(context.request))
    return json({ error: "Origem inválida." }, 403);
  const quest = findQuest(context.params.game ?? "");
  if (!quest || quest.kind !== "game")
    return json({ error: "Jogo não encontrado." }, 404);
  const client = portalClient(context.request);
  if (!client?.token)
    return json(
      { error: "Sua sessão terminou. Entre de novo para jogar." },
      401,
    );
  let body: {
    move?: unknown;
    day?: unknown;
    expectedVersion?: unknown;
    requestId?: unknown;
  };
  try {
    body = await context.request.json();
  } catch {
    return json({ error: "Jogada inválida." }, 400);
  }
  try {
    return json(
      await client.send(`/games/${encodeURIComponent(quest.key)}`, {
        method: "POST",
        body: {
          move: body?.move ?? null,
          day: body?.day,
          expectedVersion: body?.expectedVersion,
          requestId: body?.requestId,
        },
      }),
    );
  } catch (error) {
    return json({ error: gameError(error) }, gameStatus(error));
  }
};
