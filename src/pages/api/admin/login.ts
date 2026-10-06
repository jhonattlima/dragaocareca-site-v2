import type { APIRoute } from 'astro';
import { adminConfigured, json, loginCookie, passwordMatches } from '../../../lib/admin';
import { portalConfig } from '../../../portal/server';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (portalConfig().enabled) return json({ error: 'Entre com sua conta Google em /login.' }, 403);
  if (!adminConfigured()) {
    return json({ error: 'Defina ADMIN_PASSWORD no servidor.' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Senha ilegível.' }, 400);
  }

  const password = typeof (body as { password?: unknown }).password === 'string' ? (body as { password: string }).password : '';
  if (!passwordMatches(password)) {
    return json({ error: 'Senha incorreta.' }, 401);
  }

  return json({ ok: true }, 200, { 'Set-Cookie': loginCookie() });
};
