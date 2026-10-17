import { timingSafeEqual } from 'node:crypto';
import type { APIRoute } from 'astro';
import { AUTH_COLLECTION } from '../../lib/pocketbase';
import { portalClient, privateHeaders, saveAuthCookie } from '../../portal/server';
import { safeReturnTo } from '../../portal/domain';
export const GET: APIRoute = async context => {
  const code = context.url.searchParams.get('code'), state = context.url.searchParams.get('state') ?? '';
  const client = portalClient(context.request);
  client?.authStore.clear();
  let saved: { state: string; verifier: string; next: string } | null = null;
  try {
    const value = JSON.parse(context.cookies.get('dc_oauth')?.value ?? 'null');
    if (value && typeof value.state === 'string' && typeof value.verifier === 'string' && typeof value.next === 'string') saved = value;
  } catch { /* invalid cookie */ }
  context.cookies.delete('dc_oauth', { path: '/auth' });
  if (!client || !code || !saved || !state || Buffer.byteLength(state) !== Buffer.byteLength(saved.state) || !timingSafeEqual(Buffer.from(state), Buffer.from(saved.state))) return context.redirect('/login?erro=login', 303);
  try {
    await client.collection(AUTH_COLLECTION).authWithOAuth2Code('google', code, saved.verifier, new URL('/auth/callback', context.url).href);
    saveAuthCookie(client, context.request, context.cookies);
    const response = context.redirect(safeReturnTo(saved.next), 303); privateHeaders(response.headers); return response;
  } catch { return context.redirect('/login?erro=login', 303); }
};
