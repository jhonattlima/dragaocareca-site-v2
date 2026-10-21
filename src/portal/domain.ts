export type Role = 'pending' | 'teleouvinte' | 'guilder' | 'admin';
export type Profile = { id: string; account_linked?: boolean; email?: string; contact_email?: string; phone?: string; display_name: string; slug: string; character_name: string; avatar_url: string; bio: string; role: Role; status: 'active' | 'blocked'; created_at: string; support_months?: number; support_months_prior?: number; is_host?: boolean; species?: string; class_name?: string; alignment?: string; attribute?: number; emblem?: string; abilities?: unknown; level?: number; sheet_sealed?: boolean; xp?: number };
export type SupportPeriod = { id?: string; profile_id?: string; start_date: string; end_date: string | null; notes?: string };
export type Achievement = { id: string; name: string; description: string; image_url: string; rarity: string; category: string };
export type Film = { id: string; slug: string; title: string; year: number; synopsis: string; poster_url: string; runtime?: number; tmdb_id?: number };
export type FilmSession = { id: string; film_id: string; selected_by: string | null; watch_deadline: string; discussion_date: string | null; status: string };
export type Review = { id: string; film_id: string; profile_id: string; rating: number; comment: string; updated_at: string; display_name?: string };
export const roleNames: Record<Role, string> = { pending: 'Aguardando aprovação', teleouvinte: 'Teleouvinte', guilder: 'Guilder', admin: 'Administrador' };
export const hasContactEmail = (email?: string, contact?: string) => Boolean(contact || (email && !email.endsWith('@noemail.invalid')));
export const MEDAL_STEPS = [1, 2, 3, 6, 12, 24, 36, 48, 60, 72, 96, 120] as const;
export const medalSteps = (_months: number) => [...MEDAL_STEPS];
export const MEDAL_CATALOG = [
  { months: 1, name: 'Ovo Adormecido', phase: 'O Despertar', image: '/guild/medals/01_ovo_adormecido.png' },
  { months: 2, name: 'Ovo Desperto', phase: 'O Despertar', image: '/guild/medals/02_ovo_desperto.png' },
  { months: 3, name: 'Ovo Rachado', phase: 'O Despertar', image: '/guild/medals/03_ovo_rachado.png' },
  { months: 6, name: 'Dragão Filhote', phase: 'O Crescimento', image: '/guild/medals/04_dragao_filhote.png' },
  { months: 12, name: 'Dragão Jovem', phase: 'O Crescimento', image: '/guild/medals/05_dragao_jovem.png' },
  { months: 24, name: 'Dragão Adulto', phase: 'O Crescimento', image: '/guild/medals/06_dragao_adulto.png' },
  { months: 36, name: 'Dragão Guerreiro', phase: 'A Ascensão', image: '/guild/medals/07_dragao_guerreiro.png' },
  { months: 48, name: 'Dragão Guardião', phase: 'A Ascensão', image: '/guild/medals/08_dragao_guardiao.png' },
  { months: 60, name: 'Dragão Ancião', phase: 'A Ascensão', image: '/guild/medals/09_dragao_anciao.png' },
  { months: 72, name: 'Dragão Lendário', phase: 'A Imortalidade', image: '/guild/medals/10_dragao_lendario.png' },
  { months: 96, name: 'Dragão Mítico', phase: 'A Imortalidade', image: '/guild/medals/11_dragao_mitico.png' },
  { months: 120, name: 'Dragão Eterno', phase: 'A Imortalidade', image: '/guild/medals/12_dragao_eterno.png' },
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
  return medalOf(months)?.name ?? 'Dragão Eterno';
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
