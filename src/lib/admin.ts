import type { AstroCookies } from 'astro';
import { portalAdmin, portalConfig } from '../portal/server';

export function adminConfigured() { return portalConfig().ready; }
export async function isAdminRequest(request: Request, cookies?: AstroCookies) { return portalAdmin(request, cookies); }
export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', ...headers } });
}
