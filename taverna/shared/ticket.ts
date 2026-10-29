// Entry ticket to the Taverna. The Guild's site, which already knows the signed-in member, signs who
// they are with TAVERNA_SECRET; the room server checks the signature with the same secret before
// letting anyone in. Tickets live for a minute and the server accepts each one only once.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isCharacterId } from './characters.ts';

export type Traveler = { id: string; name: string; species: string; className: string; emblem: string; level: number; characterId?: string; canPreview?: boolean };
export type Ticket = Traveler & { exp: number; nonce: string };

export const TICKET_SECONDS = 60;
// Shorter secrets are refused rather than used: anyone who guesses it can walk in as any member.
export const MIN_SECRET_LENGTH = 32;

export function tavernSecret(value = process.env.TAVERNA_SECRET) {
  const secret = value?.trim() ?? '';
  return secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

const mac = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest();

export function signTicket(traveler: Traveler, secret: string, now = Date.now()) {
  const ticket: Ticket = { ...traveler, exp: now + TICKET_SECONDS * 1000, nonce: randomBytes(12).toString('base64url') };
  const body = Buffer.from(JSON.stringify(ticket)).toString('base64url');
  return `${body}.${mac(body, secret).toString('base64url')}`;
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '');

export function readTicket(value: unknown, secret: string, now = Date.now()): Ticket | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  const [body, signature, extra] = value.split('.');
  if (!body || !signature || extra !== undefined) return null;
  const expected = mac(body, secret), given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let data: Record<string, unknown>;
  try { data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
  if (typeof data.exp !== 'number' || data.exp <= now || data.exp > now + TICKET_SECONDS * 1000) return null;
  if (typeof data.id !== 'string' || !data.id || typeof data.nonce !== 'string' || !data.nonce) return null;
  return {
    id: data.id, nonce: data.nonce, exp: data.exp,
    ...(isCharacterId(data.characterId)?{characterId:data.characterId}:{}),
    ...(data.canPreview===true?{canPreview:true}:{}),
    name: text(data.name, 60) || 'Aventureiro', species: text(data.species, 40), className: text(data.className, 40), emblem: text(data.emblem, 24),
    level: Number.isInteger(data.level) ? Math.min(Math.max(data.level as number, 0), 99) : 0,
  };
}
