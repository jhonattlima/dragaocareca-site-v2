export type Role = 'pending' | 'teleouvinte' | 'guilder' | 'admin';
export type Profile = { portrait_default?:string; birthday_md?:string; birthday_hidden?:boolean; id: string; account_linked?: boolean; tavern_character?: string; tavern_master?: boolean; email?: string; contact_email?: string; phone?: string; display_name: string; slug: string; character_name: string; avatar_url: string; bio: string; role: Role; status: 'active' | 'blocked'; created_at: string; support_months?: number; support_months_prior?: number; is_host?: boolean; species?: string; class_name?: string; alignment?: string; attribute?: number; emblem?: string; abilities?: unknown; level?: number; sheet_sealed?: boolean; xp?: number };
export type SupportPeriod = { id?: string; profile_id?: string; start_date: string; end_date: string | null; notes?: string };
export type Achievement = { badge_image_url?:string; id: string; name: string; description: string; image_url: string; rarity: string; category: string };
export type Film = { id: string; slug: string; title: string; year: number; synopsis: string; poster_url: string; runtime?: number; tmdb_id?: number };
export type FilmSession = { id: string; film_id: string; selected_by: string | null; watch_deadline: string; discussion_date: string | null; status: string };
export type Review = { id: string; film_id: string; profile_id: string; rating: number; comment: string; updated_at: string; display_name?: string };
import { currentMedalStep } from '../../compartilhado/medals.ts';
export { MEDAL_STEPS, MEDAL_CATALOG, medalSteps, currentMedalStep, medalOf, durationLabel, medalName } from '../../compartilhado/medals.ts';
export const roleNames: Record<Role, string> = { pending: 'Aguardando aprovação', teleouvinte: 'Teleouvinte', guilder: 'Guilder', admin: 'Administrador' };
export const hasContactEmail = (email?: string, contact?: string) => Boolean(contact || (email && !email.endsWith('@noemail.invalid')));
export const profileInsignia = (profile: Pick<Profile, 'is_host' | 'support_months'>) => profile.is_host ? { kind: 'host' as const, months: null } : { kind: 'support' as const, months: currentMedalStep(profile.support_months ?? 0) };
export const totalSupportMonths = (periods: SupportPeriod[], prior = 0) => supportMonths(periods) + Math.max(0, Math.floor(prior));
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
  if (!value || value.length > 2048 || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(value)) return '/membros';
  try { return new URL(value, 'https://guild.invalid').origin === 'https://guild.invalid' ? value : '/membros'; } catch { return '/membros'; }
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
}
