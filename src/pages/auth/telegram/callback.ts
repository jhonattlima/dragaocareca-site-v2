import { timingSafeEqual } from 'node:crypto';
import type { APIRoute } from 'astro';
import { ClientResponseError, type RecordModel } from 'pocketbase';
import { privateHeaders, saveAuthCookie } from '../../../portal/server';
import { safeReturnTo } from '../../../portal/domain';
import { loginUrl, phoneClient } from '../../../portal/phone';
import { TELEGRAM_CALLBACK, TELEGRAM_COOKIE, TELEGRAM_HINT_COOKIE } from '../../../portal/telegram';

// Telegram comes back here with a one-time code; PocketBase trades it for the phone number and opens the session.
export const GET: APIRoute = async context => {
  const code = context.url.searchParams.get('code'), state = context.url.searchParams.get('state') ?? '';
  let saved: { state: string; verifier: string; next: string } | null = null;
  try {
    const value = JSON.parse(context.cookies.get(TELEGRAM_COOKIE)?.value ?? 'null');
    if (value && typeof value.state === 'string' && typeof value.verifier === 'string' && typeof value.next === 'string') saved = value;
  } catch { /* invalid cookie */ }
  context.cookies.delete(TELEGRAM_COOKIE, { path: '/auth' });
  const next = safeReturnTo(saved?.next ?? null);
  const go = (url: string) => { const response = context.redirect(url, 303); privateHeaders(response.headers); return response; };
  // No code: the member closed Telegram's page or refused to share the number.
  if (!code) return go(loginUrl({ erro: context.url.searchParams.has('error') ? 'telegram-cancelado' : 'telegram' }, next));
  const client = phoneClient();
  if (!client || !saved || !state || Buffer.byteLength(state) !== Buffer.byteLength(saved.state) || !timingSafeEqual(Buffer.from(state), Buffer.from(saved.state))) return go(loginUrl({ erro: 'telegram' }, next));
  try {
    const auth = await client.send<{ token: string; record: RecordModel }>('/api/dc/telegram/login', { method: 'POST', body: { code, verifier: saved.verifier, redirectUri: new URL(TELEGRAM_CALLBACK, context.url).href } });
    client.authStore.save(auth.token, auth.record);
    saveAuthCookie(client, context.request, context.cookies);
    return go(next);
  } catch (error) {
    if (!(error instanceof ClientResponseError) || error.status !== 404) return go(loginUrl({ erro: 'telegram' }, next));
    const hint = String(error.response?.hint ?? '').slice(0, 40);
    if (hint) context.cookies.set(TELEGRAM_HINT_COOKIE, hint, { path: '/login', httpOnly: true, sameSite: 'lax', secure: context.url.protocol === 'https:', maxAge: 300 });
    return go(loginUrl({ erro: 'telegram-numero' }, next));
  }
};
