import type { APIContext, AstroCookies } from "astro";
import type { Profile } from "./domain.ts";
import {
  GuildApiClient,
  GuildApiError,
  guildBackendConfig,
  guildCookieName,
  normalizeGuildRecord,
} from "../lib/guild-api.ts";
import { PortalRepository } from "./repository.ts";

export const SESSION_SECONDS = 400 * 24 * 60 * 60;
export function portalConfig() {
  const config = guildBackendConfig();
  const enabled = process.env.PORTAL_ENABLED !== "false";
  return { ...config, enabled, ready: enabled && config.configured };
}
export function portalClient(request: Request) {
  if (!portalConfig().ready) return null;
  const client = new GuildApiClient();
  const name = guildCookieName(new URL(request.url));
  const match = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(name + "="));
  if (match) {
    try {
      const value = decodeURIComponent(match.slice(name.length + 1));
      if (/^guild_[A-Za-z0-9_-]{43}$/.test(value)) client.token = value;
    } catch {}
  }
  return client;
}
export function saveAuthCookie(
  client: GuildApiClient,
  request: Request,
  cookies?: AstroCookies,
) {
  if (!/^guild_[A-Za-z0-9_-]{43}$/.test(client.token))
    throw new GuildApiError(401, { code: "invalid_session" });
  cookies?.set(guildCookieName(new URL(request.url)), client.token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(request.url).protocol === "https:",
    maxAge: SESSION_SECONDS,
  });
}
export function clearAuthCookie(cookies?: AstroCookies, url?: URL) {
  cookies?.delete(url ? guildCookieName(url) : "__Host-dc_guild_session", {
    path: "/",
    secure: url ? url.protocol === "https:" : true,
  });
  if (!url) cookies?.delete("dc_guild_session", { path: "/" });
}
export async function portalSession(request: Request, cookies?: AstroCookies) {
  const client = portalClient(request),
    db = client ? new PortalRepository(client) : null;
  const empty = {
    db,
    profile: null as Profile | null,
    user: null as { id: string } | null,
    error: null as string | null,
  };
  if (!client?.token) return empty;
  try {
    const { profile: raw } = await client.send<{
      profile: Record<string, any>;
    }>("/me");
    if (
      !raw ||
      typeof raw.id !== "string" ||
      !["pending", "guilder", "teleouvinte", "admin"].includes(raw.role) ||
      raw.status !== "active"
    )
      throw new GuildApiError(401);
    const profile = normalizeGuildRecord({
      ...raw,
      id: raw.id,
      character_name: raw.character_name ?? "",
      avatar_url: raw.avatar_url ?? "",
      bio: raw.bio ?? "",
    } as { id: string }) as Profile;
    client.profile = profile;
    saveAuthCookie(client, request, cookies);
    return { db, profile, user: { id: profile.id }, error: null };
  } catch (error) {
    if (
      error instanceof GuildApiError &&
      [400, 401, 403].includes(error.status)
    ) {
      client.token = "";
      clearAuthCookie(cookies, new URL(request.url));
      return empty;
    }
    return {
      ...empty,
      error: "Não foi possível carregar seu perfil. Tente novamente.",
    };
  }
}
export async function googleProvider(client: GuildApiClient | null) {
  if (!client) return null;
  try {
    const value = await client.send<{ providers: string[] }>("/auth/providers");
    return value.providers.includes("google") ? { name: "google" } : null;
  } catch {
    return null;
  }
}
export async function contextSession(
  context: Pick<APIContext, "request" | "cookies">,
) {
  return portalSession(context.request, context.cookies);
}
export async function portalAdmin(request: Request, cookies?: AstroCookies) {
  const session = await portalSession(request, cookies);
  return (
    session.profile?.role === "admin" && session.profile.status === "active"
  );
}
export function privateHeaders(headers: Headers) {
  headers.set("Cache-Control", "private, no-store");
  headers.set("Vary", "Cookie");
}
