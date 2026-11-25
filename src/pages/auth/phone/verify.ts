import type { APIRoute } from 'astro';
import type { GuildRecord } from '../../../lib/guild-api.ts';
import { privateHeaders, saveAuthCookie } from '../../../portal/server';
import { sameOrigin } from '../../../portal/domain';
import { allow, clearPending, loginUrl, phoneClient, readPending } from '../../../portal/phone';

// Step 2: exchange the code for a regular PocketBase session cookie.
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const pending = readPending(context.cookies);
  const next = pending?.next ?? '/membros';
  const go = (url: string) => { const response = context.redirect(url, 303); privateHeaders(response.headers); return response; };
  if (!pending) return go(loginUrl({ erro: 'expirado' }, next));
  if (!allow(context, 'phone-verify', 12)) return go(loginUrl({ etapa: 'codigo', erro: 'espera' }, next));
  const form = await context.request.formData().catch(() => null);
  const code = String(form?.get('code') ?? '').replace(/\D/g, '');
  const client = phoneClient();
  if (!client || code.length !== 6) return go(loginUrl({ etapa: 'codigo', erro: 'codigo' }, next));
  try {
    const auth = await client.send<{ token: string; record: GuildRecord }>('/auth/phone/verify', { method: 'POST', body: { phone: pending.phone, code } });
    client.token=auth.token;client.profile=auth.record;
    saveAuthCookie(client, context.request, context.cookies);
    clearPending(context.cookies);
    return go(next);
  } catch {
    return go(loginUrl({ etapa: 'codigo', erro: 'codigo' }, next));
  }
};
