// Links from the public app to the independent Guild runtime. Production paths share the
// canonical origin; GUILD_URL may still override the destination for isolated previews.
export type GuildLinks = { onGuild: false; guildBase: string; guildLogin: string; siteBase: '' };

const DEV_GUILD = 'http://guilda.localhost:4321';

export function guildOrigin(url: URL) {
  const configured = process.env.GUILD_URL?.trim();
  if (configured) { try { return new URL(configured).origin; } catch { /* use the defaults below */ } }
  if (url.hostname === 'localhost' || url.hostname.endsWith('.localhost')) return DEV_GUILD;
  // Production hosts the Guild on this same canonical domain. Local development
  // retains guilda.localhost so both apps can run side by side.
  return url.origin;
}

export function guildLinks(url: URL): GuildLinks {
  const guildBase = guildOrigin(url);
  return { onGuild: false, guildBase, guildLogin: `${guildBase}/login`, siteBase: '' };
}

// Same shape the shared components and the Guild app use.
export const hostLinks = (Astro: { url: URL }) => guildLinks(Astro.url);
