import type { APIContext, AstroCookies } from 'astro';
import type PocketBase from 'pocketbase';
import { ClientResponseError } from 'pocketbase';
import type { Profile } from './domain';
import { AUTH_COLLECTION, AUTH_COOKIE, backendClient, backendConfig, normalizeRecord } from '../lib/pocketbase';
import { PortalRepository } from './repository';

// The browser can cap persistent cookies; each visit renews the maximum practical lifetime.
// Blocking a member still ends access on the next request.
export const SESSION_SECONDS = 400 * 24 * 60 * 60;

export function portalConfig() {
  const config = backendConfig();
  const enabled = process.env.PORTAL_ENABLED !== 'false';
  return { ...config, enabled, ready: enabled && config.configured };
}
export function portalClient(request: Request) {
  if (!portalConfig().ready) return null;
  const client = backendClient();
  const match = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)dc_auth=([^;]+)/);
  if (client && match) {
    try { client.authStore.save(decodeURIComponent(match[1])); } catch { client.authStore.clear(); }
  }
  return client;
}
export function saveAuthCookie(client: PocketBase, request: Request, cookies?: AstroCookies) {
  cookies?.set(AUTH_COOKIE, client.authStore.token, { path: '/', httpOnly: true, sameSite: 'lax', secure: new URL(request.url).protocol === 'https:', maxAge: SESSION_SECONDS });
}
export function clearAuthCookie(cookies?: AstroCookies) { cookies?.delete(AUTH_COOKIE, { path: '/' }); }
export async function portalSession(request: Request, cookies?: AstroCookies) {
  const client = portalClient(request);
  const db = client ? new PortalRepository(client) : null;
  const empty = { db, profile: null as Profile | null, user: null as { id: string } | null, error: null as string | null };
  if (!client || !client.authStore.isValid) return empty;
  try {
    const { record } = await client.collection(AUTH_COLLECTION).authRefresh();
    const profile = normalizeRecord(record) as unknown as Profile;
    if (profile.status !== 'active') { client.authStore.clear(); clearAuthCookie(cookies); return empty; }
    saveAuthCookie(client, request, cookies);
    return { db, profile, user: { id: record.id }, error: null };
  } catch (error) {
    if (error instanceof ClientResponseError && [400, 401, 403].includes(error.status)) { client.authStore.clear(); clearAuthCookie(cookies); return empty; }
    return { ...empty, error: 'Não foi possível carregar seu perfil. Tente novamente.' };
  }
}
export async function googleProvider(client: PocketBase | null) {
  if (!client) return null;
  try { return (await client.collection(AUTH_COLLECTION).listAuthMethods()).oauth2.providers.find(provider => provider.name === 'google') ?? null; } catch { return null; }
}
export async function contextSession(context: Pick<APIContext, 'request' | 'cookies'>) { return portalSession(context.request, context.cookies); }
export async function portalAdmin(request: Request, cookies?: AstroCookies) {
  const session = await portalSession(request, cookies);
  return session.profile?.role === 'admin' && session.profile.status === 'active';
}
export function privateHeaders(headers: Headers) { headers.set('Cache-Control', 'private, no-store'); headers.set('Vary', 'Cookie'); }
