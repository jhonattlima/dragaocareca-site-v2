import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { APIContext } from "astro";
import { GuildApiError, guildOidcCookie } from "../lib/guild-api.ts";
import { portalClient, privateHeaders, saveAuthCookie } from "./server.ts";
import { safeReturnTo, sameOrigin } from "./domain.ts";
type Provider = "telegram" | "google";
type Context = Pick<APIContext, "request" | "cookies" | "url" | "redirect">;
const callback = (provider: Provider) =>
  provider === "telegram" ? "/auth/telegram/callback" : "/auth/callback";
const failure = (provider: Provider) =>
  provider === "telegram" ? "telegram" : "login";
const go = (context: Context, path: string) => {
  const response = context.redirect(path, 303);
  privateHeaders(response.headers);
  return response;
};
export async function startOidc(context: Context, provider: Provider) {
  if (!sameOrigin(context.request))
    return new Response("Origem inválida.", { status: 403 });
  const client = portalClient(context.request);
  if (!client) return go(context, "/login?erro=" + failure(provider));
  const form = await context.request.formData().catch(() => null);
  const linking = form?.get("mode") === "link";
  const next = linking
    ? "/membros/conta"
    : safeReturnTo(String(form?.get("next") ?? "/membros"));
  const verifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256")
    .update(verifier)
    .digest("base64url");
  try {
    const result = await client.send<{
      flowId: string;
      state: string;
      authorizationUrl: string;
    }>(linking ? "/me/auth/oidc/start" : "/auth/oidc/start", {
      method: "POST",
      body: {
        provider,
        redirectUri: new URL(callback(provider), context.url).href,
        codeChallenge,
      },
    });
    if (
      !/^[a-z0-9]{15}$/.test(result.flowId) ||
      typeof result.state !== "string" ||
      result.state.length < 32
    )
      throw new Error("Invalid login contract");
    const target = new URL(result.authorizationUrl),
      allowed =
        provider === "telegram"
          ? "https://oauth.telegram.org"
          : "https://accounts.google.com";
    if (target.origin !== allowed || target.username || target.password)
      throw new Error("Invalid provider redirect");
    context.cookies.set(
      guildOidcCookie(provider, context.url),
      JSON.stringify({
        flowId: result.flowId,
        state: result.state,
        verifier,
        next,
        linking,
      }),
      {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: context.url.protocol === "https:",
        maxAge: 600,
      },
    );
    return go(context, target.href);
  } catch {
    return go(
      context,
      linking
        ? "/membros/conta?erro=vinculo"
        : "/login?erro=" + failure(provider),
    );
  }
}
export async function finishOidc(context: Context, provider: Provider) {
  const cookie = guildOidcCookie(provider, context.url);
  let saved: {
    flowId: string;
    state: string;
    verifier: string;
    next: string;
    linking?: boolean;
  } | null = null;
  try {
    const value = JSON.parse(context.cookies.get(cookie)?.value ?? "null");
    if (
      value &&
      ["flowId", "state", "verifier", "next"].every(
        (k) => typeof value[k] === "string",
      )
    )
      saved = value;
  } catch {}
  context.cookies.delete(cookie, {
    path: "/",
    secure: context.url.protocol === "https:",
  });
  const code = context.url.searchParams.get("code"),
    state = context.url.searchParams.get("state") ?? "";
  if (
    !saved ||
    !code ||
    Buffer.byteLength(state) !== Buffer.byteLength(saved.state) ||
    !timingSafeEqual(Buffer.from(state), Buffer.from(saved.state))
  )
    return go(context, "/login?erro=" + failure(provider));
  const client = portalClient(context.request);
  if (!client) return go(context, "/login?erro=" + failure(provider));
  try {
    const result = await client.send<{
      token: string;
      record: { id: string; role: string; status: string };
    }>("/auth/oidc/finish", {
      method: "POST",
      body: { flowId: saved.flowId, state, code, verifier: saved.verifier },
    });
    if (
      !result.record ||
      result.record.status !== "active" ||
      typeof result.record.id !== "string"
    )
      throw new Error("Invalid member contract");
    client.token = result.token;
    client.profile = result.record;
    saveAuthCookie(client, context.request, context.cookies);
    return go(context, safeReturnTo(saved.next));
  } catch (error) {
    const reason =
      provider === "telegram" &&
      error instanceof GuildApiError &&
      error.response.code === "member_not_registered"
        ? "telegram-numero"
        : failure(provider);
    return go(
      context,
      saved.linking ? "/membros/conta?erro=vinculo" : "/login?erro=" + reason,
    );
  }
}
