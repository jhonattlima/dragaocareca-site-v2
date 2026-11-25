// Server-side member transport. It never knows podcast-admin tokens or PocketBase authentication.
export type GuildRecord = { id: string; [key: string]: any };
export class GuildApiError extends Error {
  readonly status: number;
  readonly response: Record<string, any>;
  readonly url: string;
  constructor(status: number, response: Record<string, any> = {}, url = "") {
    super(
      typeof response.code === "string"
        ? response.code
        : "guild_request_failed",
    );
    this.status = status;
    this.response = response;
    this.url = url;
  }
}
export function guildBackendConfig() {
  const value =
    process.env.GUILD_API_BASE_URL?.trim() ||
    "https://api.dragaocareca.com/v1/guild";
  const base = new URL(value);
  if (
    !["https:", "http:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw new Error("Invalid Guild API URL");
  return {
    url: base.href.replace(/\/+$/, ""),
    configured: process.env.PORTAL_ENABLED !== "false",
  };
}
export function guildCookieName(url: URL) {
  return url.protocol === "https:"
    ? "__Host-dc_guild_session"
    : "dc_guild_session";
}
export function guildOidcCookie(provider: "google" | "telegram", url: URL) {
  return url.protocol === "https:"
    ? "__Host-dc_guild_oidc_" + provider
    : "dc_guild_oidc_" + provider;
}
export function canonicalGuildUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  if (value.startsWith("/v1/guild/public/files/"))
    return new URL(
      value,
      process.env.GUILD_PUBLIC_API_BASE_URL || "https://api.dragaocareca.com",
    ).href;
  if (value.startsWith("/v1/guild/files/"))
    return "/api/guild-file/" + encodeURIComponent(value.split("/").at(-1)!);
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\"))
    return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
export function normalizeGuildRecord(row: GuildRecord) {
  const value: GuildRecord = {
    ...row,
    profile_id: row.member_id ?? row.profile_id,
    created_at: row.created_at ?? row.created ?? "",
    updated_at: row.updated_at ?? row.updated ?? "",
  };
  if ("event_key" in row) {
    value.quest = row.event_key;
    value.xp = row.delta_xp;
  }
  for (const key of [
    "avatar_url",
    "image_url",
    "badge_image_url",
    "poster_url",
    "photo_url",
  ])
    if (key in value) value[key] = canonicalGuildUrl(value[key]);
  return value;
}
export class GuildApiClient {
  token = "";
  profile: GuildRecord | null = null;
  readonly base: string;
  constructor(base = guildBackendConfig().url) {
    this.base = base;
  }
  async send<T = unknown>(
    resource: string,
    options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
  ): Promise<T> {
    if (
      !resource.startsWith("/") ||
      resource.startsWith("//") ||
      resource.includes("\\") ||
      resource.split("?")[0]!.split("/").includes("..")
    )
      throw new Error("Invalid Guild resource");
    const headers: Record<string, string> = { Accept: "application/json" };
    if (this.token) headers.Authorization = "Bearer " + this.token;
    const isForm = options.body instanceof FormData;
    if (options.body !== undefined && !isForm)
      headers["Content-Type"] = "application/json";
    const response = await fetch(this.base + resource, {
      method: options.method ?? "GET",
      headers,
      ...(options.body === undefined
        ? {}
        : {
            body: isForm
              ? (options.body as FormData)
              : JSON.stringify(options.body),
          }),
      signal: options.signal ?? AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!response.ok) {
      let body: Record<string, any> = {};
      try {
        const parsed = await response.json();
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
          body = parsed;
      } catch {}
      throw new GuildApiError(response.status, body, resource.split("?")[0]);
    }
    return response.status === 204
      ? (undefined as T)
      : ((await response.json()) as T);
  }
  async file(fileId: string) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(fileId)) throw new GuildApiError(404);
    const response = await fetch(
      this.base + "/files/" + encodeURIComponent(fileId),
      {
        headers: { Authorization: "Bearer " + this.token },
        signal: AbortSignal.timeout(10000),
        redirect: "error",
      },
    );
    if (!response.ok) throw new GuildApiError(response.status);
    return response;
  }
}
