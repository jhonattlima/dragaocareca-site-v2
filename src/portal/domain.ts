export type Role = 'pending' | 'teleouvinte' | 'guilder' | 'admin';
export type Profile = { id: string; auth_user_id?: string; email?: string; display_name: string; slug: string; character_name: string; avatar_url: string; bio: string; role: Role; status: 'active' | 'blocked'; created_at: string; support_months?: number };
export type SupportPeriod = { id?: string; profile_id?: string; start_date: string; end_date: string | null; notes?: string };
export type Achievement = { id: string; name: string; description: string; image_url: string; rarity: string; category: string };
export type Film = { id: string; slug: string; title: string; year: number; synopsis: string; poster_url: string };
export type FilmSession = { id: string; film_id: string; selected_by: string | null; watch_deadline: string; discussion_date: string | null; status: string };
export type Review = { id: string; film_id: string; profile_id: string; rating: number; comment: string; updated_at: string; display_name?: string };
export const roleNames: Record<Role, string> = { pending: 'Aguardando aprovação', teleouvinte: 'Teleouvinte', guilder: 'Guilder', admin: 'Administrador' };
export const medalSteps = (months: number) => [1, 2, 3, 6, 9, 12, ...Array.from({ length: Math.max(1, Math.floor(Math.max(0, months) / 6) - 1) }, (_, i) => 18 + i * 6)];
export function durationLabel(months: number) {
  const years = Math.floor(months / 12), rest = months % 12;
  return [years ? `${years} ${years === 1 ? 'ano' : 'anos'}` : '', rest || !years ? `${rest} ${rest === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ');
}
export function medalName(months: number) {
  return ({ 1: 'Ovo de Dragão', 2: 'Filhote', 3: 'Dragonete', 6: 'Dragão Jovem', 9: 'Dragão', 12: 'Dragão Veterano', 18: 'Dragão Ancião' } as Record<number, string>)[months] ?? 'Dragão Lendário';
}
export const validRating = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 5 && Number.isInteger(value * 2);
export function safeImage(value: string | null | undefined) {
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return value;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
}
export function safeReturnTo(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') && !/[\\\r\n]/.test(value) ? value : '/guilda';
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
}
// Full calendar months; remaining days across interrupted periods count in blocks of 30.
export function supportMonths(periods: SupportPeriod[], today = new Date().toISOString().slice(0, 10)) {
  const parse = (text: string) => Date.parse(`${text}T00:00:00Z`);
  const ranges = periods.map(p => [parse(p.start_date), parse(p.end_date && p.end_date < today ? p.end_date : today) + 86400000])
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && s < e).sort((a, b) => a[0] - b[0]);
  const merged: number[][] = [];
  for (const range of ranges) { const last = merged.at(-1); if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]); else merged.push([...range]); }
  let whole = 0, days = 0;
  for (const [s, e] of merged) {
    const start = new Date(s), end = new Date(e);
    let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    const anchor = (n: number) => { const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + n, 1)); d.setUTCDate(Math.min(start.getUTCDate(), new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return +d; };
    if (anchor(months) > e) months--;
    whole += months; days += (e - anchor(months)) / 86400000;
  }
  return whole + Math.floor(days / 30);
}
