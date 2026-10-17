import { randomBytes } from 'node:crypto';
import type { APIRoute } from 'astro';
import { googleProvider, portalClient, privateHeaders } from '../../portal/server';
import { sameOrigin, safeReturnTo } from '../../portal/domain';
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const client = portalClient(context.request);
  client?.authStore.clear();
  const provider = await googleProvider(client);
  if (!provider) return context.redirect('/login?erro=login', 303);
  const form = await context.request.formData();
  const state = randomBytes(32).toString('hex');
  const callback = new URL('/auth/callback', context.url).href;
  context.cookies.set('dc_oauth', JSON.stringify({ state, verifier: provider.codeVerifier, next: safeReturnTo(String(form.get('next') ?? '/membros')) }), { path: '/auth', httpOnly: true, sameSite: 'lax', secure: context.url.protocol === 'https:', maxAge: 600 });
  const target = new URL(provider.authURL + encodeURIComponent(callback));
  target.searchParams.set('state', state);
  const response = context.redirect(target.href, 303); privateHeaders(response.headers); return response;
};
