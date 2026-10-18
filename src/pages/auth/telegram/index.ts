import type { APIRoute } from 'astro';
import { privateHeaders } from '../../../portal/server';
import { sameOrigin, safeReturnTo } from '../../../portal/domain';
import { loginUrl } from '../../../portal/phone';
import { TELEGRAM_CALLBACK, TELEGRAM_COOKIE, pkce, telegramConfig } from '../../../portal/telegram';

// Sends the member to Telegram, asking for the verified phone number that identifies them in the Guild.
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const form = await context.request.formData().catch(() => null);
  const next = safeReturnTo(String(form?.get('next') ?? '/membros'));
  const config = await telegramConfig();
  if (!config) return context.redirect(loginUrl({ erro: 'telegram' }, next), 303);
  const { verifier, challenge, state } = pkce();
  context.cookies.set(TELEGRAM_COOKIE, JSON.stringify({ state, verifier, next }), { path: '/auth', httpOnly: true, sameSite: 'lax', secure: context.url.protocol === 'https:', maxAge: 600 });
  const target = new URL(config.authUrl);
  for (const [key, value] of Object.entries({ client_id: config.clientId, redirect_uri: new URL(TELEGRAM_CALLBACK, context.url).href, response_type: 'code', scope: 'openid phone', state, code_challenge: challenge, code_challenge_method: 'S256' })) target.searchParams.set(key, value);
  const response = context.redirect(target.href, 303); privateHeaders(response.headers); return response;
};
