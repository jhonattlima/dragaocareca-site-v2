export type Role = 'pending' | 'teleouvinte' | 'guilder' | 'admin';
export type Profile = { id: string; account_linked?: boolean; email?: string; contact_email?: string; phone?: string; display_name: string; slug: string; character_name: string; avatar_url: string; bio: string; role: Role; status: 'active' | 'blocked'; created_at: string; support_months?: number; support_months_prior?: number; species?: string; class_name?: string; alignment?: string; attribute?: number; emblem?: string; abilities?: unknown; level?: number; sheet_sealed?: boolean; xp?: number };
export type SupportPeriod = { id?: string; profile_id?: string; start_date: string; end_date: string | null; notes?: string };
export type Achievement = { id: string; name: string; description: string; image_url: string; rarity: string; category: string };
export type Film = { id: string; slug: string; title: string; year: number; synopsis: string; poster_url: string; runtime?: number; tmdb_id?: number };
export type FilmSession = { id: string; film_id: string; selected_by: string | null; watch_deadline: string; discussion_date: string | null; status: string };
export type Review = { id: string; film_id: string; profile_id: string; rating: number; comment: string; updated_at: string; display_name?: string };
export const roleNames: Record<Role, string> = { pending: 'Aguardando aprovação', teleouvinte: 'Teleouvinte', guilder: 'Guilder', admin: 'Administrador' };
export const hasContactEmail = (email?: string, contact?: string) => Boolean(contact || (email && !email.endsWith('@noemail.invalid')));
export const MEDAL_STEPS = [1, 2, 3, 6, 12, 24, 36, 48, 60, 72, 96, 120] as const;
export const medalSteps = (_months: number) => [...MEDAL_STEPS];
export const totalSupportMonths = (periods: SupportPeriod[], prior = 0) => supportMonths(periods) + Math.max(0, Math.floor(prior));
export function durationLabel(months: number) {
  const years = Math.floor(months / 12), rest = months % 12;
  return [years ? `${years} ${years === 1 ? 'ano' : 'anos'}` : '', rest || !years ? `${rest} ${rest === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ');
}
export function medalName(months: number) {
  return ({ 1: 'Ovo de Dragão', 2: 'Ovo de Bronze', 3: 'Ovo de Prata', 6: 'Ovo de Ouro', 12: 'Dragão Filhote', 24: 'Dragão Jovem', 36: 'Dragão Guardião', 48: 'Dragão Nobre', 60: 'Dragão Ancião', 72: 'Dragão Épico', 96: 'Dragão Lendário', 120: 'Dragão Ancião Lendário' } as Record<number, string>)[months] ?? 'Dragão Ancião Lendário';
}
// CommonJS shared with PocketBase hooks: use the default export so Vite never relies on stale named-export detection.
import rules from '@guilda/rules';
export type { Ability } from '@guilda/rules';
export const { validRating, supportMonths, normalizePhone, maskPhone, validAbilities }: typeof import('@guilda/rules') = rules;
export function safeImage(value: string | null | undefined) {
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return value;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
}
export function safeReturnTo(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') && !/[\\\r\n]/.test(value) ? value : '/membros';
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
}
