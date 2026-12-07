// Production Guild/auth routes share the public site's origin. Do not synthesize a
// historical guilda.* host, even when an old production GUILD_URL remains configured.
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
  return url.origin;
}

export function guildLinks(url: URL): GuildLinks {
  const origin = guildOrigin(url);
  const guildBase = origin === url.origin ? `${origin}/membros` : origin;
  return { onGuild: false, guildBase, guildLogin: `${origin}/login?next=%2Fmembros`, siteBase: '' };
}

// Same shape the shared components and the Guild app use.
export const hostLinks = (Astro: { url: URL }) => guildLinks(Astro.url);
