import type { APIRoute } from 'astro';
import { ClientResponseError } from 'pocketbase';
import { privateHeaders } from '../../../portal/server';
import { normalizePhone, sameOrigin, safeReturnTo } from '../../../portal/domain';
import { CHANNEL_NAMES, RESEND_SECONDS, allow, loginUrl, phoneClient, readPending, savePending, type PhoneChannel } from '../../../portal/phone';

// Step 1: ask PocketBase to send a one-time code to a registered number.
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const form = await context.request.formData().catch(() => null);
  const pending = form?.get('resend') ? readPending(context.cookies) : null;
  const next = pending?.next ?? safeReturnTo(String(form?.get('next') ?? '/membros'));
  const back = (params: Record<string, string>) => { const response = context.redirect(loginUrl(params, next), 303); privateHeaders(response.headers); return response; };
  const client = phoneClient();
  const phone = pending?.phone ?? normalizePhone(form?.get('phone'));
  const channel = String(form?.get('channel') ?? pending?.channel ?? '') as PhoneChannel;
  if (!client || !form) return back({ erro: 'indisponivel' });
  if (!phone) return back({ erro: 'telefone' });
  if (!(channel in CHANNEL_NAMES)) return back({ erro: 'canal' });
  if (!allow(context, 'phone-request', 6)) return back({ erro: 'espera' });
  try {
    await client.send('/api/dc/phone/request', { method: 'POST', body: { phone, channel } });
    savePending(context, { phone, channel, next, sentAt: Date.now() });
    return back({ etapa: 'codigo' });
  } catch (error) {
    const status = error instanceof ClientResponseError ? error.status : 0;
    if (status === 429) {
      // A code was sent moments ago and is still valid.
      const retryAfter = Math.min(RESEND_SECONDS, Number((error as ClientResponseError).response?.retryAfter) || RESEND_SECONDS);
      if (!pending) savePending(context, { phone, channel, next, sentAt: Date.now() - 1000 * (RESEND_SECONDS - retryAfter) });
      return back({ etapa: 'codigo', erro: 'espera' });
    }
    if (status === 502) return back({ erro: 'entrega', canal: channel, ...(pending ? { etapa: 'codigo' } : {}) });
    return back({ erro: status === 400 ? 'telefone' : 'indisponivel' });
  }
};
