import { createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'guilda_admin';

export function adminPassword(): string {
  const fromProcess = process.env.ADMIN_PASSWORD;
  const fromMeta = import.meta.env.ADMIN_PASSWORD;
  const raw = typeof fromProcess === 'string' && fromProcess.trim() ? fromProcess : fromMeta;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function adminConfigured(): boolean {
  return adminPassword().length >= 4;
}

export function cookieToken(): string {
  return createHmac('sha256', adminPassword()).update('guilda-admin-v1').digest('hex');
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function passwordMatches(input: string): boolean {
  if (!adminConfigured()) return false;
  return safeEqual(input, adminPassword());
}

export function isAdminRequest(request: Request): boolean {
  if (!adminConfigured()) return false;
  const header = request.headers.get('cookie') ?? '';
  const match = header.match(/(?:^|;\s*)guilda_admin=([^;]+)/);
  if (!match) return false;
  try {
    return safeEqual(decodeURIComponent(match[1]), cookieToken());
  } catch {
    return false;
  }
}

export function loginCookie(): string {
  return `${ADMIN_COOKIE}=${cookieToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`;
}

export function logoutCookie(): string {
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}
