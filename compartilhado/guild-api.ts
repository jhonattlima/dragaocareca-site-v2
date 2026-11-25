// Public Guild contracts only. Never attach podcast-admin or PocketBase credentials.
export type GuildMember = {
  id: string;
  display_name: string;
  slug: string;
  character_name: string | null;
  role_name: string;
  is_host: boolean;
  support_months: number;
  avatar_url: string | null;
};
export type GuildAchievement = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  rarity: string;
  scope: "guild" | "game";
  game_key: string | null;
  image_url: string | null;
  badge_image_url: string | null;
};
export type GuildFilm = {
  id: string;
  slug: string;
  title: string;
  year: number;
  synopsis: string | null;
  poster_url: string | null;
  runtime: number | null;
};
export type GuildGame = {
  key: string;
  title: string;
  cadence: string;
  playable: boolean;
};
export type GuildScroll = {
  id: string;
  title: string;
  body: string;
  author: string;
  discoverer: string;
  wiki_place: string;
  released_at: string;
  series_order?: number;
};
type Resources = {
  members: GuildMember;
  achievements: GuildAchievement;
  films: GuildFilm;
  "wiki-scrolls": GuildScroll;
};
export type GuildResult<T> = { items: T[]; available: boolean; stale: boolean };
const object = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const strings = (v: Record<string, unknown>, names: string[]) =>
  names.every((n) => typeof v[n] === "string");
const nullable = (v: Record<string, unknown>, names: string[]) =>
  names.every((n) => v[n] === null || typeof v[n] === "string");
export function guildBaseUrl(value: string) {
  const url = new URL(value);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid public Guild API URL");
  return url.href.replace(/\/+$/, "");
}
export function guildImageUrl(value: unknown, base: string): string | null {
  if (typeof value !== "string" || !value) return null;
  if (/^\/guild\/(?:achievements|portraits)\/[a-zA-Z0-9_.-]+\.(?:webp|png|jpe?g)$/.test(value)) return value;
  try {
    const url = new URL(value, base);
    if (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    )
      return url.href;
  } catch {}
  return null;
}
function decode<K extends keyof Resources>(
  key: K,
  value: unknown,
  base: string,
): Resources[K] {
  if (!object(value) || !strings(value, ["id"]))
    throw new Error("Invalid Guild item");
  let result: unknown;
  if (
    key === "members" &&
    strings(value, ["display_name", "slug", "role_name"]) &&
    nullable(value, ["character_name", "avatar_url"]) &&
    typeof value.is_host === "boolean" &&
    Number.isInteger(value.support_months) &&
    Number(value.support_months) >= 0
  ) {
    result = {
      id: value.id,
      display_name: value.display_name,
      slug: value.slug,
      character_name: value.character_name,
      role_name: value.role_name,
      is_host: value.is_host,
      support_months: value.support_months,
      avatar_url: guildImageUrl(value.avatar_url, base),
    };
  } else if (
    key === "achievements" &&
    strings(value, ["name", "rarity"]) &&
    nullable(value, [
      "description",
      "category",
      "game_key",
      "image_url",
      "badge_image_url",
    ]) &&
    ["guild", "game"].includes(String(value.scope))
  ) {
    result = {
      id: value.id,
      name: value.name,
      description: value.description,
      category: value.category,
      rarity: value.rarity,
      scope: value.scope,
      game_key: value.game_key,
      image_url: guildImageUrl(value.image_url, base),
      badge_image_url: guildImageUrl(value.badge_image_url, base),
    };
  } else if (
    key === "films" &&
    strings(value, ["slug", "title"]) &&
    nullable(value, ["synopsis", "poster_url"]) &&
    typeof value.year === "number" &&
    Number.isFinite(value.year) &&
    (value.runtime === null ||
      (typeof value.runtime === "number" && Number.isFinite(value.runtime)))
  ) {
    result = {
      id: value.id,
      slug: value.slug,
      title: value.title,
      year: value.year,
      synopsis: value.synopsis,
      poster_url: guildImageUrl(value.poster_url, base),
      runtime: value.runtime,
    };
  } else if (
    key === "wiki-scrolls" &&
    strings(value, [
      "title",
      "body",
      "author",
      "discoverer",
      "wiki_place",
      "released_at",
    ]) &&
    (value.series_order === undefined || Number.isInteger(value.series_order))
  ) {
    result = {
      id: value.id,
      title: value.title,
      body: value.body,
      author: value.author,
      discoverer: value.discoverer,
      wiki_place: value.wiki_place,
      released_at: value.released_at,
      ...(value.series_order === undefined
        ? {}
        : { series_order: value.series_order }),
    };
  }
  if (!result) throw new Error("Invalid Guild " + key + " contract");
  return result as Resources[K];
}
export function createGuildPublicClient(
  baseValue: string,
  request: typeof fetch = fetch,
  now: () => number = Date.now,
) {
  const base = guildBaseUrl(baseValue);
  const cache = new Map<
    string,
    { until: number; value: GuildResult<unknown> }
  >();
  const pending = new Map<string, Promise<GuildResult<unknown>>>();
  async function list<K extends keyof Resources>(
    key: K,
  ): Promise<GuildResult<Resources[K]>> {
    const hit = cache.get(key);
    if (hit && hit.until > now()) return hit.value as GuildResult<Resources[K]>;
    const existing = pending.get(key);
    if (existing) return existing as Promise<GuildResult<Resources[K]>>;
    const load = (async () => {
      try {
        const items: Resources[K][] = [];
        const ids = new Set<string>();
        for (let offset = 0; offset < 10000; offset += 100) {
          const response = await request(
            `${base}/public/${key}?limit=100&offset=${offset}`,
            { signal: AbortSignal.timeout(6000), redirect: "error" },
          );
          if (!response.ok) throw new Error("Guild HTTP " + response.status);
          const payload: unknown = await response.json();
          if (
            !object(payload) ||
            !Array.isArray(payload.items) ||
            payload.limit !== 100 ||
            payload.offset !== offset ||
            payload.items.length > 100
          )
            throw new Error("Invalid Guild page");
          for (const raw of payload.items) {
            const row = decode(key, raw, base);
            if (ids.has(row.id)) throw new Error("Duplicate Guild page item");
            ids.add(row.id);
            items.push(row);
          }
          if (payload.items.length < 100) {
            const value = { items, available: true, stale: false };
            cache.set(key, { until: now() + 60000, value });
            return value;
          }
        }
        throw new Error("Guild pagination limit reached");
      } catch {
        const value = {
          items: (hit?.value.items ?? []) as Resources[K][],
          available: hit?.value.available ?? false,
          stale: Boolean(hit?.value.available),
        };
        cache.set(key, { until: now() + 15000, value });
        return value;
      } finally {
        pending.delete(key);
      }
    })();
    pending.set(key, load as Promise<GuildResult<unknown>>);
    return load;
  }
  async function games(): Promise<GuildResult<GuildGame>> {
    try {
      const response = await request(`${base}/public/games`, {
        signal: AbortSignal.timeout(6000),
        redirect: "error",
      });
      if (!response.ok) throw new Error("Games unavailable");
      const data: unknown = await response.json();
      if (
        !object(data) ||
        !Array.isArray(data.items) ||
        typeof data.gameplayAvailable !== "boolean"
      )
        throw new Error("Invalid games");
      const items = data.items.map((v) => {
        if (
          !object(v) ||
          !strings(v, ["key", "title", "cadence"]) ||
          typeof v.playable !== "boolean"
        )
          throw new Error("Invalid game");
        return {
          key: String(v.key),
          title: String(v.title),
          cadence: String(v.cadence),
          playable: Boolean(data.gameplayAvailable && v.playable),
        };
      });
      return { items, available: true, stale: false };
    } catch {
      return { items: [], available: false, stale: false };
    }
  }
  return { list, games };
}
