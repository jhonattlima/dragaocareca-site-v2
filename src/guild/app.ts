import type { AstroGlobal } from 'astro';
import { portalSession } from '../portal/server';
import type { Profile } from '../portal/domain';
import { GUILD_PREFIX, guildLinks } from './host';

// The Guild is its own members' app, apart from the public site. Its pages live under /membros in the
// project; on the Guild's subdomain they answer at the root (see guild/host.ts and the middleware).
export const GUILD_NAV = [
  { key: 'salao', path: '', label: 'Salão', title: 'Salão da Guilda', icon: 'mug' },
  { key: 'ficha', path: '/ficha', label: 'Ficha', title: 'Minha ficha', icon: 'scroll' },
  { key: 'membros', path: '/aventureiros', label: 'Membros', title: 'Membros da Guilda', icon: 'users' },
  { key: 'mesas', path: '/mesas', label: 'Mesas', title: 'Mesas', icon: 'table' },
  { key:'taverna',path:'/taverna',label:'Taverna',title:'Taverna da Guilda',icon:'mug' },
  {key:'pergaminhos',path:'/pergaminhos',label:'Pergaminhos',title:'Meus pergaminhos',icon:'scroll'},
  { key: 'quests', path: '/quests', label: 'Missões', title: 'Missões', icon: 'quest' },
  { key: 'notificacoes', path: '/notificacoes', label: 'Notificações', title: 'Notificações', icon: 'spark' },
  { key: 'rankings', path: '/rankings', label: 'Rankings', title: 'Rankings', icon: 'trophy' },
  { key: 'medalhas', path: '/medalhas', label: 'Medalhas', title: 'Medalhas', icon: 'medal' },
  { key: 'podcast', path: '/episodios', label: 'Podcast', title: 'Podcast', icon: 'headphones' },
] as const;
export type GuildSection = (typeof GUILD_NAV)[number]['key'];
// The four areas that get their own tab on phones; the rest live under "Mais".
export const GUILD_TABS: GuildSection[] = ['salao', 'ficha', 'membros', 'mesas'];

type Session = Awaited<ReturnType<typeof portalSession>>;
type Gate = { session: Session; base: string; profile: Profile; redirect: null } | { session: Session; base: string; profile: null; redirect: Response };

// Links to the app from this request's host; `${base}/ficha`, and `base || '/'` for its home.
export const guildBase = (Astro: Pick<AstroGlobal, 'locals' | 'url'>) => (Astro.locals.guild ?? guildLinks(Astro.url)).guildBase;

// Every page of the app needs a signed-in member; anyone else goes to the door with a way back.
export async function guildSession(Astro: AstroGlobal): Promise<Gate> {
  const session = await portalSession(Astro.request, Astro.cookies);
  const base = guildBase(Astro);
  if (session.user && session.profile) return { session, base, profile: session.profile, redirect: null };
  const path = Astro.url.pathname.startsWith(GUILD_PREFIX) ? Astro.url.pathname.slice(GUILD_PREFIX.length) : Astro.url.pathname;
  const next = encodeURIComponent(`${base}${path}`.replace(/^$/, '/') + Astro.url.search);
  return { session, base, profile: null, redirect: Astro.redirect(`/login?next=${next}`) };
}
