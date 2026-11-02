import type { AstroGlobal } from 'astro';
import { guildSession } from './app';
import type { Profile, Role } from '../portal/domain';

// The team's back office, inside the Guild app: a settings-style area with a vertical menu. Pages live under
// /membros/admin (on the Guild's host, /admin) and write through /api/portal, which checks the role again.
export type AdminKey = 'painel' | 'membros' | 'apoios' | 'feitos' | 'filmao' | 'top5' | 'historico' | 'personagens' | 'gerenciadores';
export type AdminItem = { key: AdminKey; path: string; label: string; hint: string; icon: string; tabs?: { key: string; label: string }[] };

export const ADMIN_NAV: { group: string; items: AdminItem[] }[] = [
  { group: 'Geral', items: [{ key: 'painel', path: '', label: 'Painel', hint: 'O que precisa de atenção agora', icon: 'spark' }] },
  { group: 'Comunidade', items: [
    { key: 'personagens', path: '/personagens', label: 'Personagens', hint: 'Vínculos das contas e teste do Mestre', icon: 'users' },
    { key: 'membros', path: '/membros', label: 'Membros', hint: 'Pré-cadastros, papéis e acesso', icon: 'users' },
    { key: 'apoios', path: '/apoios', label: 'Apoios', hint: 'Períodos de apoio de cada Guilder', icon: 'shield' },
  ] },
  { group: 'Conquistas', items: [
    { key: 'feitos', path: '/feitos', label: 'Feitos', hint: 'Catálogo de feitos e quem já ganhou', icon: 'medal', tabs: [{ key: 'catalogo', label: 'Catálogo' }, { key: 'concedidos', label: 'Concedidos' }] },
  ] },
  { group: 'Mesas e quests', items: [
    {key:'gerenciadores',path:'/gerenciadores',label:'Eventos e missões',hint:'Pergaminhos, gincanas e estatísticas',icon:'scroll'},
    { key: 'filmao', path: '/filmao', label: 'Filmão', hint: 'Filmes, sessões e notas da Guilda', icon: 'reel', tabs: [{ key: 'filmes', label: 'Filmes' }, { key: 'avaliacoes', label: 'Avaliações' }] },
    { key: 'top5', path: '/top5', label: 'Top 5 de jogos', hint: 'Listas publicadas pela Guilda', icon: 'gamepad' },
  ] },
  { group: 'Registro', items: [{ key: 'historico', path: '/historico', label: 'Histórico', hint: 'As últimas ações da equipe', icon: 'clock' }] },
];
export const adminItem = (key: AdminKey) => ADMIN_NAV.flatMap(group => group.items).find(item => item.key === key)!;

type Db = NonNullable<Awaited<ReturnType<typeof guildSession>>['session']['db']>;
export type AdminGate =
  | { redirect: Response }
  | { redirect: null; denied: true; db: null; profile: Profile; base: string; admin: string }
  | { redirect: null; denied: false; db: Db; profile: Profile; base: string; admin: string };

// Every admin page: a signed-in member (or the door), then an active admin. Anyone else gets a polite 403
// rendered inside the app (`denied`), never the data.
export async function adminGate(Astro: AstroGlobal): Promise<AdminGate> {
  const gate = await guildSession(Astro);
  if (gate.redirect) return { redirect: gate.redirect };
  const admin = `${gate.base}/admin`;
  const db = gate.session.db;
  if (gate.profile.role !== 'admin' || gate.profile.status !== 'active' || !db) {
    Astro.response.status = 403;
    return { redirect: null, denied: true, db: null, profile: gate.profile, base: gate.base, admin };
  }
  return { redirect: null, denied: false, db, profile: gate.profile, base: gate.base, admin };
}

export const ROLE_INFO: Record<Role, { label: string; hint: string }> = {
  pending: { label: 'Aguardando aprovação', hint: 'Já entrou, mas ainda não foi aprovado: só olha.' },
  teleouvinte: { label: 'Teleouvinte', hint: 'Membro da comunidade: conversa, joga e faz quests.' },
  guilder: { label: 'Guilder', hint: 'Apoiador: tudo do teleouvinte, mais as notas do Filmão.' },
  admin: { label: 'Administrador', hint: 'Tudo isso e esta administração.' },
};
export const RARITIES = [
  { key: 'Comum', tint: '#929ba3' }, { key: 'Incomum', tint: '#7fbf7a' }, { key: 'Raro', tint: '#6fa8dc' },
  { key: 'Épico', tint: '#b48ae0' }, { key: 'Lendário', tint: '#f2a03d' },
];
export const rarityTint = (rarity: string) => RARITIES.find(item => item.key === rarity)?.tint ?? '#c9b48c';
export const SESSION_STATUS: Record<string, { label: string; tone: string }> = {
  proximo: { label: 'Próxima sessão', tone: 'is-soon' },
  em_andamento: { label: 'Em cartaz', tone: 'is-live' },
  encerrado: { label: 'Encerrada', tone: 'is-done' },
};

// Dates as the team reads them: "25/10/2026", or "25 out 2026" when there is room.
export const dayLabel = (value?: string | null) => {
  const day = String(value ?? '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split('-').reverse().join('/') : '';
};
export const today = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const whenLabel = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).replace('.', '');
};
export const supportActive = (period: { end_date?: string | null }) => !period.end_date || period.end_date >= today();

// What the audit log's raw entries mean, in a sentence.
const TARGETS: Record<string, [string, string]> = {
  dc_profiles: ['um membro', 'membros'], dc_support_periods: ['um período de apoio', 'apoios'], dc_achievements: ['um feito', 'feitos'],
  dc_profile_achievements: ['uma concessão de feito', 'feitos'], dc_films: ['um filme', 'filmao'], dc_film_sessions: ['uma sessão do Filmão', 'filmao'],
  dc_film_reviews: ['uma avaliação do Filmão', 'filmao'], dc_entries: ['uma lista do Top 5', 'top5'],
};
const VERBS: Record<string, string> = { CREATE: 'criou', UPDATE: 'editou', DELETE: 'excluiu' };
export const auditLine = (action: string, target: string) => `${VERBS[action] ?? action.toLowerCase()} ${TARGETS[target]?.[0] ?? target}`;
export const auditArea = (target: string) => (TARGETS[target]?.[1] ?? 'historico') as AdminKey;

// A film's poster: the team's upload or link first, then what TMDB found.
export const filmPoster = (film: { poster_url?: string; meta?: unknown }) => film.poster_url || ((film.meta as { poster?: string } | null)?.poster ?? '');
// A stored phone (+5511987654321) as people type it: (11) 98765-4321.
export const phoneLabel = (phone?: string | null) => {
  const digits = String(phone ?? '').replace(/\D/g, '');
  const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : '';
  return local ? `(${local.slice(0, 2)}) ${local.slice(2, -4)}-${local.slice(-4)}` : String(phone ?? '');
};
// Whether a pre-registered member has shown up. Only Google sign-ins mark the account as linked, so phone and
// Telegram members count once they leave a trace: XP, a character name, a portrait or a story.
export const showedUp = (person: { account_linked?: boolean; xp?: number; character_name?: string; avatar_url?: string; bio?: string }) =>
  !!(person.account_linked || (person.xp ?? 0) > 0 || person.character_name || person.avatar_url || person.bio);
