// Links from the public site to the Guild, a separate app on its own address. The site never answers on
// the Guild's host, so these links are always absolute. GUILD_URL sets the address; without it, the Guild is
// guilda. in front of the site's domain, and in development the Guild's dev server at guilda.localhost:4321.
export type GuildLinks = { onGuild: false; guildBase: string; guildLogin: string; siteBase: '' };

const DEV_GUILD = 'http://guilda.localhost:4321';

export function guildOrigin(url: URL) {
  const configured = process.env.GUILD_URL?.trim();
  if (configured) { try { return new URL(configured).origin; } catch { /* use the defaults below */ } }
  if (url.hostname === 'localhost' || url.hostname.endsWith('.localhost')) return DEV_GUILD;
  // dragaocareca.com → guilda.dragaocareca.com; top5dc.amostra.site → guilda.amostra.site
  const labels = url.hostname.split('.');
  return `${url.protocol}//guilda.${labels.length > 2 ? labels.slice(1).join('.') : url.hostname}`;
}

export function guildLinks(url: URL): GuildLinks {
  const guildBase = guildOrigin(url);
  return { onGuild: false, guildBase, guildLogin: `${guildBase}/login`, siteBase: '' };
}

// Same shape the shared components and the Guild app use.
export const hostLinks = (Astro: { url: URL }) => guildLinks(Astro.url);
