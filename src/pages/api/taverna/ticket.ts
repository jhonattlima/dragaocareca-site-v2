import type { APIRoute } from "astro";
import { isCharacterId } from "../../../../taverna/shared/characters.ts";
import { isTavernMaster } from "../../../portal/tavern-master";
import { contextSession, privateHeaders } from "../../../portal/server";
import { portalClient } from "../../../portal/server";

// Where browsers find the Taverna's server: TAVERNA_URL in production, the same host on port 2567 in dev.
function tavernUrl(url: URL) {
  const configured = process.env.TAVERNA_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  return import.meta.env.DEV ? `${url.protocol}//${url.hostname}:2567` : "";
}

// Where browsers look for a way to each other for voice and video: TAVERNA_ICE, a JSON list of ICE
// servers (a TURN server gets calls through strict networks), or else a public STUN server.
function iceServers(): unknown[] {
  try {
    const value = JSON.parse(process.env.TAVERNA_ICE ?? "");
    if (Array.isArray(value)) return value;
  } catch {
    /* not set */
  }
  return [{ urls: "stun:stun.l.google.com:19302" }];
}

function reply(status: number, body: object) {
  const headers = new Headers({ "Content-Type": "application/json" });
  privateHeaders(headers);
  return new Response(JSON.stringify(body), { status, headers });
}

// API-owned opaque one-minute ticket, redeemed once by the authenticated Taverna server.
export const GET: APIRoute = async (context) => {
  const server = tavernUrl(context.url);
  if (!server)
    return reply(503, {
      error: "A Taverna ainda não foi aberta neste servidor.",
    });
  const { profile, error } = await contextSession(context);
  if (!profile)
    return reply(error ? 503 : 401, {
      error: error ?? "Entre na Guilda para abrir a Taverna.",
    });
  if (
    profile.role === "pending" ||
    profile.status !== "active" ||
    !isCharacterId(profile.tavern_character)
  )
    return reply(403, {
      error:
        "Seu personagem ainda não está disponível. A equipe precisa vincular uma arte pronta à sua conta para liberar a Taverna.",
    });
  let ticket: string;
  try {
    const client = portalClient(context.request);
    if (!client) throw Error("Unavailable");
    const result = await client.send<{ ticket: string }>("/tavern/tickets", {
      method: "POST",
      body: {},
    });
    if (!/^[A-Za-z0-9_-]{43}$/.test(result.ticket))
      throw Error("Invalid ticket");
    ticket = result.ticket;
  } catch {
    return reply(503, {
      error: "Não foi possível emitir o ingresso. Tente novamente.",
    });
  }
  return reply(200, {
    ticket,
    server,
    ice: iceServers(),
    canPreview: isTavernMaster(profile),
  });
};
