// Public pages and Guild pages are served by one Site V2 runtime and origin.
export type GuildLinks = { onGuild: false; guildBase: string; guildLogin: string; siteBase: '' };

export function guildLinks(_url: URL): GuildLinks {
  return { onGuild: false, guildBase: '/membros', guildLogin: '/login?next=%2Fmembros', siteBase: '' };
}

// Same shape the shared components and the Guild app use.
export const hostLinks = (Astro: { url: URL }) => guildLinks(Astro.url);
