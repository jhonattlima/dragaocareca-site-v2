import type { APIRoute } from 'astro';
import { portalClient, privateHeaders } from '../../portal/server';
import { sameOrigin, safeReturnTo } from '../../portal/domain';
export const POST: APIRoute = async context => {
  if (!sameOrigin(context.request)) return new Response('Origem inválida.', { status: 403 });
  const db = portalClient(context.request, context.cookies);
  if (!db) return context.redirect('/login', 303);
  const form = await context.request.formData();
  context.cookies.set('dc_return_to', safeReturnTo(String(form.get('next') ?? '/guilda')), { path: '/auth', httpOnly: true, sameSite: 'lax', secure: context.url.protocol === 'https:', maxAge: 600 });
  const callback = new URL('/auth/callback', context.url).href;
  const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback, skipBrowserRedirect: true } });
  if (error || !data.url) return context.redirect('/login?erro=login', 303);
  const response = context.redirect(data.url, 303); privateHeaders(response.headers); return response;
};
