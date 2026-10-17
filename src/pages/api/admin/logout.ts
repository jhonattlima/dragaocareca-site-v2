import type { APIRoute } from 'astro';
import { json } from '../../../lib/admin';
import { clearAuthCookie } from '../../../portal/server';
export const POST: APIRoute = async ({ cookies }) => { clearAuthCookie(cookies); return json({ ok: true }); };
