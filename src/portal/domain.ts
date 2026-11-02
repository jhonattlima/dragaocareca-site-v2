export type Role = 'pending' | 'teleouvinte' | 'guilder' | 'admin';
export type Profile = { portrait_default?:string; birthday_md?:string; birthday_hidden?:boolean; id: string; account_linked?: boolean; tavern_character?: string; tavern_master?: boolean; email?: string; contact_email?: string; phone?: string; display_name: string; slug: string; character_name: string; avatar_url: string; bio: string; role: Role; status: 'active' | 'blocked'; created_at: string; support_months?: number; support_months_prior?: number; is_host?: boolean; species?: string; class_name?: string; alignment?: string; attribute?: number; emblem?: string; abilities?: unknown; level?: number; sheet_sealed?: boolean; xp?: number };
export type SupportPeriod = { id?: string; profile_id?: string; start_date: string; end_date: string | null; notes?: string };
export type Achievement = { badge_image_url?:string; id: string; name: string; description: string; image_url: string; rarity: string; category: string };
export type Film = { id: string; slug: string; title: string; year: number; synopsis: string; poster_url: string; runtime?: number; tmdb_id?: number };
export type FilmSession = { id: string; film_id: string; selected_by: string | null; watch_deadline: string; discussion_date: string | null; status: string };
export type Review = { id: string; film_id: string; profile_id: string; rating: number; comment: string; updated_at: string; display_name?: string };
export const roleNames: Record<Role, string> = { pending: 'Aguardando aprovação', teleouvinte: 'Teleouvinte', guilder: 'Guilder', admin: 'Administrador' };
export const hasContactEmail = (email?: string, contact?: string) => Boolean(contact || (email && !email.endsWith('@noemail.invalid')));
export const MEDAL_STEPS = [1, 2, 3, 4, 7, 12, 18, 24, 36, 48, 60, 72, 84, 102, 120] as const;
export const medalSteps = (_months: number) => [...MEDAL_STEPS];
export const MEDAL_CATALOG = [
  { months: 1, name: 'Ovo de Bronze', phase: 'Bronze', image: '/guild/medals/01-ovo-bronze.png' },
  { months: 2, name: 'Dragão Filhote de Bronze', phase: 'Bronze', image: '/guild/medals/02-dragao-filhote-bronze.png' },
  { months: 3, name: 'Dragão Ancião de Bronze', phase: 'Bronze', image: '/guild/medals/03-dragao-anciao-bronze.png' },
  { months: 4, name: 'Ovo de Prata', phase: 'Prata', image: '/guild/medals/04-ovo-prata.png' },
  { months: 7, name: 'Dragão Filhote de Prata', phase: 'Prata', image: '/guild/medals/05-dragao-filhote-prata.png' },
  { months: 12, name: 'Dragão Ancião de Prata', phase: 'Prata', image: '/guild/medals/06-dragao-anciao-prata.png' },
  { months: 18, name: 'Ovo de Ouro', phase: 'Ouro', image: '/guild/medals/07-ovo-ouro.png' },
  { months: 24, name: 'Dragão Filhote de Ouro', phase: 'Ouro', image: '/guild/medals/08-dragao-filhote-ouro.png' },
  { months: 36, name: 'Dragão Ancião de Ouro', phase: 'Ouro', image: '/guild/medals/09-dragao-anciao-ouro.png' },
  { months: 48, name: 'Ovo de Diamante', phase: 'Diamante', image: '/guild/medals/10-ovo-diamante.png' },
  { months: 60, name: 'Dragão Filhote de Diamante', phase: 'Diamante', image: '/guild/medals/11-dragao-filhote-diamante.png' },
  { months: 72, name: 'Dragão Ancião de Diamante', phase: 'Diamante', image: '/guild/medals/12-dragao-anciao-diamante.png' },
  { months: 84, name: 'Ovo Místico', phase: 'Mística', image: '/guild/medals/13-ovo-mistico.png' },
  { months: 102, name: 'Dragão Filhote Místico', phase: 'Mística', image: '/guild/medals/14-dragao-filhote-mistico.png' },
  { months: 120, name: 'Dragão Ancião Místico', phase: 'Mística', image: '/guild/medals/15-dragao-anciao-mistico.png' },
] as const;
export const currentMedalStep = (months: number) => [...MEDAL_STEPS].reverse().find(step => step <= Math.floor(Math.max(0, months))) ?? null;
export const medalOf = (months: number) => MEDAL_CATALOG.find(item => item.months === months) ?? null;
export const profileInsignia = (profile: Pick<Profile, 'is_host' | 'support_months'>) => profile.is_host ? { kind: 'host' as const, months: null } : { kind: 'support' as const, months: currentMedalStep(profile.support_months ?? 0) };
export const totalSupportMonths = (periods: SupportPeriod[], prior = 0) => supportMonths(periods) + Math.max(0, Math.floor(prior));
export function durationLabel(months: number) {
  const years = Math.floor(months / 12), rest = months % 12;
  return [years ? `${years} ${years === 1 ? 'ano' : 'anos'}` : '', rest || !years ? `${rest} ${rest === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ');
}
export function medalName(months: number) {
  return medalOf(months)?.name ?? 'Dragão Ancião Místico';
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
