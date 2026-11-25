import test from "node:test";
import assert from "node:assert/strict";
import {
  GuildApiClient,
  guildCookieName,
  guildOidcCookie,
} from "../../src/lib/guild-api.ts";
import { startOidc, finishOidc } from "../../src/portal/oidc.ts";
import { safeReturnTo } from "../../src/portal/domain.ts";
import { portalSession, saveAuthCookie } from "../../src/portal/server.ts";
process.env.GUILD_API_BASE_URL = "https://api.example/v1/guild";
const original = globalThis.fetch;
function context(path, method = "GET", body, initial = {}) {
  const url = new URL(path, "https://guild.example");
  const values = new Map(Object.entries(initial));
  const operations = [];
  return {
    url,
    request: new Request(url, {
      method,
      ...(method === "POST" ? { headers: { Origin: url.origin }, body } : {}),
    }),
    cookies: {
      get: (key) => (values.has(key) ? { value: values.get(key) } : undefined),
      set: (key, value, options) => {
        values.set(key, value);
        operations.push({ kind: "set", key, value, options });
      },
      delete: (key, options) => {
        values.delete(key);
        operations.push({ kind: "delete", key, options });
      },
    },
    redirect: (location, status = 303) =>
      new Response(null, { status, headers: { Location: location } }),
    values,
    operations,
  };
}
test("safe-return paths reject control characters and protocol-relative redirects", () => {
  for (const value of [
    "//evil.example",
    "/\t/evil.example",
    "/\\evil.example",
    "/\n/evil",
    "https://evil.example",
    "/" + "x".repeat(3000),
  ])
    assert.equal(safeReturnTo(value), "/membros");
  assert.equal(
    safeReturnTo("/membros/ficha?tab=stats"),
    "/membros/ficha?tab=stats",
  );
});
test("OIDC start delegates state/nonce to API and stores host-only PKCE cookie", async () => {
  let body;
  globalThis.fetch = async (url, init) => {
    assert.equal(url, "https://api.example/v1/guild/auth/oidc/start");
    body = JSON.parse(init.body);
    assert.equal(init.headers.Authorization, undefined);
    return Response.json({
      flowId: "a".repeat(15),
      state: "s".repeat(43),
      authorizationUrl:
        "https://oauth.telegram.org/auth?state=" + "s".repeat(43),
    });
  };
  const form = new FormData();
  form.set("next", "/membros/ficha");
  const ctx = context("/auth/telegram", "POST", form);
  const response = await startOidc(ctx, "telegram");
  assert.equal(response.status, 303);
  assert.ok(
    response.headers.get("location").startsWith("https://oauth.telegram.org/"),
  );
  const cookie = ctx.operations.find((o) => o.kind === "set");
  assert.equal(cookie.key, "__Host-dc_guild_oidc_telegram");
  assert.equal(cookie.options.path, "/");
  assert.equal(cookie.options.secure, true);
  assert.equal(cookie.options.httpOnly, true);
  assert.equal(cookie.options.sameSite, "lax");
  const saved = JSON.parse(cookie.value);
  assert.equal(saved.flowId, "a".repeat(15));
  assert.equal(body.codeChallenge.length, 43);
  assert.equal(
    body.redirectUri,
    "https://guild.example/auth/telegram/callback",
  );
});
test("callback state mismatch never exchanges code or issues session", async () => {
  globalThis.fetch = async () => {
    throw new Error("Callback must reject locally");
  };
  const url = new URL("https://guild.example/auth/telegram/callback");
  const name = guildOidcCookie("telegram", url);
  const ctx = context(
    "/auth/telegram/callback?code=one-time&state=wrong",
    "GET",
    undefined,
    {
      [name]: JSON.stringify({
        flowId: "a".repeat(15),
        state: "expected",
        verifier: "v".repeat(43),
        next: "/membros",
      }),
    },
  );
  const response = await finishOidc(ctx, "telegram");
  assert.equal(response.headers.get("location"), "/login?erro=telegram");
  assert.ok(!ctx.operations.some((o) => o.kind === "set"));
});
test("valid callback accepts opaque Guild token and uses secure host-only session cookie", async () => {
  const token = "guild_" + "a".repeat(43),
    state = "s".repeat(43);
  let call;
  globalThis.fetch = async (url, init) => {
    call = JSON.parse(init.body);
    return Response.json({
      token,
      record: { id: "m".repeat(15), role: "guilder", status: "active" },
    });
  };
  const name = guildOidcCookie("telegram", new URL("https://guild.example"));
  const ctx = context(
    "/auth/telegram/callback?code=one-time&state=" + state,
    "GET",
    undefined,
    {
      [name]: JSON.stringify({
        flowId: "a".repeat(15),
        state,
        verifier: "v".repeat(43),
        next: "/membros/ficha",
      }),
    },
  );
  const response = await finishOidc(ctx, "telegram");
  assert.equal(response.headers.get("location"), "/membros/ficha");
  assert.equal(call.verifier, "v".repeat(43));
  const cookie = ctx.operations.find((o) => o.kind === "set");
  assert.equal(cookie.key, "__Host-dc_guild_session");
  assert.equal(cookie.value, token);
  assert.equal(cookie.options.secure, true);
});
test("private session uses Bearer to Guild me and never calls PocketBase or shares request auth", async () => {
  const token = "guild_" + "b".repeat(43),
    calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, auth: init.headers.Authorization });
    return Response.json({
      profile: {
        id: "m".repeat(15),
        role: "guilder",
        status: "active",
        display_name: "Member",
        slug: "member",
        character_name: null,
        bio: null,
        avatar_url: null,
      },
    });
  };
  const request = new Request("https://guild.example/membros", {
    headers: {
      Cookie: guildCookieName(new URL("https://guild.example")) + "=" + token,
    },
  });
  const session = await portalSession(request);
  assert.equal(session.profile.id, "m".repeat(15));
  assert.deepEqual(calls, [
    { url: "https://api.example/v1/guild/me", auth: "Bearer " + token },
  ]);
  const anonymous = await portalSession(
    new Request("https://guild.example/membros"),
  );
  assert.equal(anonymous.profile, null);
  assert.equal(calls.length, 1);
  const ctx = context("/membros");
  const client = new GuildApiClient();
  client.token = "old-pocketbase-token";
  assert.throws(
    () => saveAuthCookie(client, ctx.request, ctx.cookies),
    (error) =>
      error.status === 401 && error.response.code === "invalid_session",
  );
});
test.after(() => {
  globalThis.fetch = original;
});

test("linking starts an authenticated provider flow and returns to account settings", async () => {
  try {
    let requestBody;
    globalThis.fetch = async (url, init) => {
      assert.equal(
        String(url),
        "https://api.example/v1/guild/me/auth/oidc/start",
      );
      assert.equal(
        init.headers.Authorization,
        "Bearer guild_" + "e".repeat(43),
      );
      requestBody = JSON.parse(init.body);
      return Response.json({
        flowId: "a".repeat(15),
        state: "s".repeat(43),
        authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      });
    };
    const form = new FormData();
    form.set("mode", "link");
    const ctx = context("/auth/google", "POST", form);
    ctx.request = new Request(ctx.url, {
      method: "POST",
      headers: {
        Origin: ctx.url.origin,
        Cookie: "__Host-dc_guild_session=guild_" + "e".repeat(43),
      },
      body: form,
    });
    const response = await startOidc(ctx, "google");
    assert.equal(response.status, 303);
    assert.equal(requestBody.provider, "google");
    const saved = JSON.parse(
      ctx.values.get(guildOidcCookie("google", ctx.url)),
    );
    assert.equal(saved.linking, true);
    assert.equal(saved.next, "/membros/conta");
  } finally {
    globalThis.fetch = original;
  }
});

test('linked callback retains the initiating session when exchanging provider proof',async()=>{
 try{
  const token='guild_'+ 'f'.repeat(43),state='s'.repeat(43),url=new URL('https://guild.example/auth/callback');
  const ctx=context('/auth/callback?code=proof&state='+state,'GET',undefined,{[guildOidcCookie('google',url)]:JSON.stringify({flowId:'a'.repeat(15),state,verifier:'v'.repeat(43),next:'/membros/conta',linking:true})});
  ctx.request=new Request(ctx.url,{headers:{Cookie:'__Host-dc_guild_session='+token}});
  globalThis.fetch=async(_url,init)=>{assert.equal(init.headers.Authorization,'Bearer '+token);return Response.json({token,record:{id:'same-member',role:'guilder',status:'active'}});};
  const response=await finishOidc(ctx,'google');assert.equal(response.headers.get('location'),'/membros/conta');
 }finally{globalThis.fetch=original;}
});
test('failed linking returns to account settings without deleting the existing login',async()=>{
 try{
  const state='s'.repeat(43),url=new URL('https://guild.example/auth/callback');const ctx=context('/auth/callback?code=proof&state='+state,'GET',undefined,{[guildOidcCookie('google',url)]:JSON.stringify({flowId:'a'.repeat(15),state,verifier:'v'.repeat(43),next:'/membros/conta',linking:true})});
  globalThis.fetch=async()=>Response.json({code:'identity_already_linked'},{status:409});
  const response=await finishOidc(ctx,'google');assert.equal(response.headers.get('location'),'/membros/conta?erro=vinculo');assert.equal(ctx.operations.some(op=>op.kind==='delete'&&op.key===guildCookieName(url)),false);
 }finally{globalThis.fetch=original;}
});
