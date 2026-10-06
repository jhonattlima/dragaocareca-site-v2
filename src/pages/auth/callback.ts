import type { APIRoute } from 'astro';
import { portalClient, privateHeaders } from '../../portal/server';
import { safeReturnTo } from '../../portal/domain';
export const GET: APIRoute = async context => {
  const code = context.url.searchParams.get('code');
  const db = portalClient(context.request, context.cookies);
  if (!code || !db) return context.redirect('/login?erro=login', 303);
  const { error } = await db.auth.exchangeCodeForSession(code);
  if (error) return context.redirect('/login?erro=login', 303);
  const next = safeReturnTo(context.cookies.get('dc_return_to')?.value ?? '/guilda');
  context.cookies.delete('dc_return_to', { path: '/auth' });
  const response = context.redirect(next, 303); privateHeaders(response.headers); return response;
};
