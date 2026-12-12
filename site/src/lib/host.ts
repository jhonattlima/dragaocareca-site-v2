// Links from the public app to the independent Guild runtime. Production paths share the
// canonical origin; GUILD_URL may still override the destination for isolated previews.
export type GuildLinks = { onGuild: false; guildBase: string; guildLogin: string; siteBase: '' };

export function guildOrigin(url: URL) {
  const configured = process.env.GUILD_URL?.trim();
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname.endsWith('.localhost');
  if (local && configured) {
    try {
      const target = new URL(configured);
      if (['http:', 'https:'].includes(target.protocol) && !target.username && !target.password) return target.origin;
    } catch { /* same-origin local proxy is the default */ }
  }
  // The canonical production origin always stays same-origin; stale legacy
  // GUILD_URL values must not send Guild login traffic to an old subdomain.
  return url.origin;
}

export function guildLinks(url: URL): GuildLinks {
  const origin = guildOrigin(url);
  const guildBase = origin === url.origin ? `${origin}/membros` : origin;
  return { onGuild: false, guildBase, guildLogin: `${origin}/login?next=%2Fmembros`, siteBase: '' };
}

// Same shape the shared components and the Guild app use.
export const hostLinks = (Astro: { url: URL }) => guildLinks(Astro.url);
