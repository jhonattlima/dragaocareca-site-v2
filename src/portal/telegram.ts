import { createHash, randomBytes } from 'node:crypto';
import { phoneClient } from './phone';

// "Entrar com Telegram": OpenID Connect with PKCE. Astro only builds the redirect; PocketBase holds the secret and trades the code.
export const TELEGRAM_COOKIE = 'dc_telegram';
export const TELEGRAM_CALLBACK = '/auth/telegram/callback';
// Flash for the login page: which (masked) number Telegram sent when it matched no member.
export const TELEGRAM_HINT_COOKIE = 'dc_telegram_hint';
type Config = { clientId: string; authUrl: string };

let cached: { at: number; config: Config | null } | null = null;
export async function telegramConfig(): Promise<Config | null> {
  if (cached && Date.now() - cached.at < 60_000) return cached.config;
  const client = phoneClient();
  if (!client) return null;
  try {
    const value = await client.send<Partial<Config>>('/api/dc/telegram/config', { method: 'GET' });
    const config = value.clientId && value.authUrl ? { clientId: value.clientId, authUrl: value.authUrl } : null;
    cached = { at: Date.now(), config };
    return config;
  } catch { return null; }
}

export function pkce() {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url'), state: randomBytes(32).toString('hex') };
}
