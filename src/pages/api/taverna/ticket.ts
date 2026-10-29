import type { APIRoute } from 'astro';
import { isCharacterId } from '../../../../taverna/shared/characters.ts';
import { isTavernMaster } from '../../../portal/tavern-master';
import { contextSession, privateHeaders } from '../../../portal/server';
import { signTicket, tavernSecret } from '../../../../taverna/shared/ticket.ts';

// Where browsers find the Taverna's server: TAVERNA_URL in production, the same host on port 2567 in dev.
function tavernUrl(url: URL) {
  const configured = process.env.TAVERNA_URL?.trim().replace(/\/$/, '');
  if (configured) return configured;
  return import.meta.env.DEV ? `${url.protocol}//${url.hostname}:2567` : '';
}

// Where browsers look for a way to each other for voice and video: TAVERNA_ICE, a JSON list of ICE
// servers (a TURN server gets calls through strict networks), or else a public STUN server.
function iceServers(): unknown[] {
  try {
    const value = JSON.parse(process.env.TAVERNA_ICE ?? '');
    if (Array.isArray(value)) return value;
  } catch { /* not set */ }
  return [{ urls: 'stun:stun.l.google.com:19302' }];
}

// Who may enter while the Taverna is in a closed test: TAVERNA_ALLOW, member ids separated by commas or
// spaces (the id is at the end of the member's address in the admin). Empty, every member enters.
function invited(id: string) {
  const ids = (process.env.TAVERNA_ALLOW ?? '').split(/[\s,]+/).filter(Boolean);
  return ids.length === 0 || ids.includes(id);
}

function reply(status: number, body: object) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  privateHeaders(headers);
  return new Response(JSON.stringify(body), { status, headers });
}

// A one-minute entry ticket for the signed-in member, signed with TAVERNA_SECRET (see taverna/shared/ticket.ts).
export const GET: APIRoute = async context => {
  const secret = tavernSecret(), server = tavernUrl(context.url);
  if (!secret || !server) return reply(503, { error: 'A Taverna ainda não foi aberta neste servidor.' });
  const { profile, error } = await contextSession(context);
  if (!profile) return reply(error ? 503 : 401, { error: error ?? 'Entre na Guilda para abrir a Taverna.' });
  if (!invited(profile.id)) return reply(403, { error: `A Taverna está num teste fechado e abre para todos em breve. Seu código de membro é ${profile.id}.` });
  const ticket = signTicket({
    id: profile.id,
    characterId: isCharacterId(profile.tavern_character)?profile.tavern_character:undefined,
    canPreview: isTavernMaster(profile),
    name: profile.character_name || profile.display_name,
    species: profile.species ?? '',
    className: profile.class_name ?? '',
    emblem: profile.emblem ?? '',
    level: profile.level ?? 0,
  }, secret);
  return reply(200, { ticket, server, ice: iceServers(), canPreview:isTavernMaster(profile) });
};
