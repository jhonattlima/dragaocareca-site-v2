import { createServerClient, parseCookieHeader } from '@supabase/ssr';
import type { APIContext, AstroCookies } from 'astro';
import type { Profile } from './domain';

export function portalConfig() {
  const url = process.env.SUPABASE_URL?.trim() ?? '';
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
  return { url, key, enabled: process.env.PORTAL_ENABLED === 'true', ready: process.env.PORTAL_ENABLED === 'true' && !!url && !!key };
}
export function portalClient(request: Request, cookies?: AstroCookies) {
  const config = portalConfig();
  if (!config.ready) return null;
  return createServerClient(config.url, config.key, {
    cookieOptions: { path: '/', sameSite: 'lax', httpOnly: true, secure: new URL(request.url).protocol === 'https:' },
    cookies: {
      getAll: () => parseCookieHeader(request.headers.get('cookie') ?? '').map(c => ({ name: c.name, value: c.value ?? '' })),
      setAll: values => { for (const { name, value, options } of values) cookies?.set(name, value, options); },
    },
  });
}
export async function portalSession(request: Request, cookies?: AstroCookies) {
  const db = portalClient(request, cookies);
  if (!db) return { db, profile: null as Profile | null, user: null, error: null as string | null };
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return { db, profile: null, user: null, error: null };
  const result = await db.from('dc_profiles').select('*').eq('auth_user_id', user.id).maybeSingle();
  return { db, user, profile: result.data as Profile | null, error: result.error ? 'Não foi possível carregar seu perfil. Tente novamente.' : null };
}
export async function contextSession(context: Pick<APIContext, 'request' | 'cookies'>) {
  return portalSession(context.request, context.cookies);
}
export async function portalAdmin(request: Request, cookies?: AstroCookies) {
  const session = await portalSession(request, cookies);
  return session.profile?.role === 'admin' && session.profile.status === 'active';
}
export function privateHeaders(headers: Headers) {
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Vary', 'Cookie');
}
