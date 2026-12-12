// The Guild is a section of the canonical Site V2 application. Keep its routes
// under /membros on the current origin in production and local development.
export const GUILD_PREFIX = '/membros';

export type GuildLinks = {
  onGuild: boolean; // this request came in through the Guild's own host
  guildBase: string; // prefix for app links: '' on the Guild host, '/membros', or the Guild origin
  guildLogin: string; // the door, as seen from this host
  siteBase: string; // prefix for public site links: the site's origin on the Guild host, '' elsewhere
};

export function guildLinks(_url: URL): GuildLinks {
  return { onGuild: false, guildBase: GUILD_PREFIX, guildLogin: '/login', siteBase: '' };
}

// What a page or component sees; the middleware fills it for every request.
export const hostLinks = (Astro: { locals: App.Locals; url: URL }) => Astro.locals.guild ?? guildLinks(Astro.url);
