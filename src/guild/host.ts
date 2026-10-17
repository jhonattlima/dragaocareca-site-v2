// The Guild app can live on its own subdomain (guilda.dragaocareca.com) while the project keeps
// its pages under /membros. GUILD_URL turns that on in production; *.localhost turns it on in dev.
// With neither (tests on 127.0.0.1, or before the DNS exists) the app simply stays at /membros.
export const GUILD_PREFIX = '/membros';

export type GuildLinks = {
  onGuild: boolean; // this request came in through the Guild's own host
  guildBase: string; // prefix for app links: '' on the Guild host, '/membros', or the Guild origin
  guildLogin: string; // the door, as seen from this host
  siteBase: string; // prefix for public site links: '' on the site, its origin on the Guild host
};

function guildOrigin(url: URL) {
  const configured = process.env.GUILD_URL?.trim();
  if (configured) { try { return new URL(configured); } catch { return null; } }
  if (url.hostname === 'localhost' || url.hostname.endsWith('.localhost')) return new URL(`${url.protocol}//guilda.localhost${url.port ? `:${url.port}` : ''}`);
  return null;
}

export function guildLinks(url: URL): GuildLinks {
  const guild = guildOrigin(url);
  if (!guild) return { onGuild: false, guildBase: GUILD_PREFIX, guildLogin: '/login', siteBase: '' };
  if (guild.host !== url.host) return { onGuild: false, guildBase: guild.origin, guildLogin: `${guild.origin}/login`, siteBase: '' };
  const site = process.env.SITE_URL?.trim() || `${guild.protocol}//${guild.host.replace(/^[^.]+\./, '')}`;
  return { onGuild: true, guildBase: '', guildLogin: '/login', siteBase: new URL(site).origin };
}

// What a page or component sees; the middleware fills it for every request.
export const hostLinks = (Astro: { locals: App.Locals; url: URL }) => Astro.locals.guild ?? guildLinks(Astro.url);
