import { guildOrigin } from './host';

// The site reads a little public data from the Guild: the roster for its Guild page and the scrolls found in
// the wiki. These are server-to-server calls. GUILD_INTERNAL_URL can point them at a private address (the
// Guild's container on a shared Docker network, say); otherwise they go to the Guild's public address.
export const guildApi = (url: URL) => process.env.GUILD_INTERNAL_URL?.trim().replace(/\/$/, '') || guildOrigin(url);

export type RosterMember = { display_name: string; character_name: string; role_name: string; support_months: number; is_host: boolean; avatar_url: string };

// The roster changes a few times a month, so one call a minute is plenty. While the Guild is unreachable the
// page shows the last roster it got (or leaves the section out) and asks again 15 seconds later.
const FRESH_MS = 60_000;
const RETRY_MS = 15_000;
let roster: { rows: RosterMember[]; until: number } = { rows: [], until: 0 };
let pending: Promise<RosterMember[]> | null = null;

// Avatars come as paths on the Guild's host (its portraits and uploads) or as https addresses elsewhere.
function avatar(value: unknown, base: string) {
  if (typeof value !== 'string' || !value) return '';
  try {
    const url = new URL(value, base);
    if (url.username || url.password) return '';
    return url.origin === new URL(base).origin || url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

async function fetchRoster(url: URL) {
  const base = guildOrigin(url);
  try {
    const response = await fetch(`${guildApi(url)}/api/public/members`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rows: unknown = await response.json();
    if (!Array.isArray(rows)) throw new Error('resposta inesperada');
    const members = rows.map(row => ({
      display_name: String(row?.display_name ?? ''),
      character_name: String(row?.character_name ?? ''),
      role_name: String(row?.role_name ?? ''),
      support_months: Math.max(0, Number(row?.support_months) || 0),
      is_host: Boolean(row?.is_host),
      avatar_url: avatar(row?.avatar_url, base),
    })).filter(member => member.display_name);
    roster = { rows: members, until: Date.now() + FRESH_MS };
  } catch (error) {
    console.warn('[guilda] lista de aventureiros indisponível:', error instanceof Error ? error.message : String(error));
    roster = { rows: roster.rows, until: Date.now() + RETRY_MS };
  }
  return roster.rows;
}

export async function guildRoster(url: URL) {
  if (Date.now() < roster.until) return roster.rows;
  pending ??= fetchRoster(url).finally(() => { pending = null; });
  return pending;
}
