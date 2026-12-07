// The canonical production origin keeps the app under /membros. Explicit
// separate Guild hosts remain supported for development and other installations.
export const GUILD_PREFIX = '/membros';

export type GuildLinks = {
  onGuild: boolean; // this request came in through the Guild's own host
  guildBase: string; // prefix for app links: '' on the Guild host, '/membros', or the Guild origin
  guildLogin: string; // the door, as seen from this host
  siteBase: string; // prefix for public site links: the site's origin on the Guild host, '' elsewhere
};

// The public site is a separate app (site/). In development it runs on this port: npm run site:dev.
export const DEV_SITE_PORT = 4322;
const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname.endsWith('.localhost');

function guildOrigin(url: URL) {
  // Historical GUILD_URL values must not send canonical login/member traffic
  // away, or turn the canonical host into prefixless subdomain mode.
  if (['dragaocareca.com', 'www.dragaocareca.com'].includes(url.hostname.toLowerCase())) return null;
  const configured = process.env.GUILD_URL?.trim();
  if (configured) { try { return new URL(configured); } catch { return null; } }
  if (isLocal(url)) return new URL(`${url.protocol}//guilda.localhost${url.port ? `:${url.port}` : ''}`);
  return null;
}

// Where the public site is: SITE_URL, the site's dev server on localhost, or else the Guild's host
// without its first label (guilda.dragaocareca.com → dragaocareca.com).
export function siteOrigin(url: URL, guild = guildOrigin(url)) {
  const configured = process.env.SITE_URL?.trim();
  if (configured) { try { return new URL(configured).origin; } catch { return null; } }
  if (isLocal(url)) return `${url.protocol}//localhost:${DEV_SITE_PORT}`;
  return guild ? `${guild.protocol}//${guild.host.replace(/^[^.]+\./, '')}` : null;
}

export function guildLinks(url: URL): GuildLinks {
  const guild = guildOrigin(url);
  if (!guild) return { onGuild: false, guildBase: GUILD_PREFIX, guildLogin: '/login', siteBase: '' };
  if (guild.host !== url.host) return { onGuild: false, guildBase: guild.origin, guildLogin: `${guild.origin}/login`, siteBase: '' };
  return { onGuild: true, guildBase: '', guildLogin: '/login', siteBase: siteOrigin(url, guild) ?? '' };
}

// What a page or component sees; the middleware fills it for every request.
export const hostLinks = (Astro: { locals: App.Locals; url: URL }) => Astro.locals.guild ?? guildLinks(Astro.url);
