import type { APIContext, AstroCookies } from 'astro';
import { backendClient } from '../lib/pocketbase';
import { portalConfig } from './server';
import { safeReturnTo } from './domain';

// Telegram has its own sign-in (portal/telegram.ts); codes only go out by WhatsApp.
export type PhoneChannel = 'whatsapp';
export const CHANNEL_NAMES: Record<PhoneChannel, string> = { whatsapp: 'WhatsApp' };
export const PHONE_COOKIE = 'dc_phone';
export const RESEND_SECONDS = 60;
type Pending = { phone: string; channel: PhoneChannel; next: string; sentAt: number };

export function phoneClient() { return portalConfig().ready ? backendClient() : null; }

let cached: { at: number; channels: PhoneChannel[] } | null = null;
export async function phoneChannels(): Promise<PhoneChannel[]> {
  if (cached && Date.now() - cached.at < 60_000) return cached.channels;
  const client = phoneClient();
  if (!client) return [];
  try {
    const { channels } = await client.send<{ channels: string[] }>('/api/dc/phone/channels', { method: 'GET' });
    const valid = channels.filter((channel): channel is PhoneChannel => channel in CHANNEL_NAMES);
    cached = { at: Date.now(), channels: valid };
    return valid;
  } catch { return []; }
}

export function readPending(cookies: AstroCookies): Pending | null {
  try {
    const value = JSON.parse(cookies.get(PHONE_COOKIE)?.value ?? 'null');
    if (value && typeof value.phone === 'string' && value.channel in CHANNEL_NAMES && typeof value.sentAt === 'number') return { ...value, next: safeReturnTo(value.next) };
  } catch { /* invalid cookie */ }
  return null;
}
export function savePending(context: Pick<APIContext, 'cookies' | 'url'>, pending: Pending) {
  context.cookies.set(PHONE_COOKIE, JSON.stringify(pending), { path: '/', httpOnly: true, sameSite: 'lax', secure: context.url.protocol === 'https:', maxAge: 900 });
}
export function clearPending(cookies: AstroCookies) { cookies.delete(PHONE_COOKIE, { path: '/' }); }

// In-memory limiter per client IP; PocketBase also limits sends and attempts per number.
const hits = new Map<string, number[]>();
export function allow(context: Pick<APIContext, 'request' | 'clientAddress'>, bucket: string, max: number, windowMs = 10 * 60_000) {
  let ip = context.request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  if (!ip) { try { ip = context.clientAddress; } catch { ip = 'unknown'; } }
  const key = `${bucket}:${ip}`, now = Date.now();
  const recent = (hits.get(key) ?? []).filter(time => now - time < windowMs);
  if (hits.size > 5000) hits.clear();
  if (recent.length >= max) { hits.set(key, recent); return false; }
  recent.push(now); hits.set(key, recent);
  return true;
}

export function loginUrl(params: Record<string, string>, next: string) {
  const search = new URLSearchParams(params);
  if (next !== '/membros') search.set('next', next);
  return `/login?${search}`;
}
