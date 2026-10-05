import type { APIRoute } from 'astro';
import { json, logoutCookie } from '../../../lib/admin';
import { portalClient } from '../../../portal/server';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  const db = portalClient(request, cookies);
  if (db) await db.auth.signOut({ scope: 'local' });
  return json({ ok: true }, 200, { 'Set-Cookie': logoutCookie() });
};
