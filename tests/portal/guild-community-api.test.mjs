import test from "node:test";
import assert from "node:assert/strict";
import { GuildApiClient } from "../../src/lib/guild-api.ts";
import { PortalRepository } from "../../src/portal/repository.ts";

test("own profile sends uploaded image through purpose-bound API before typed profile patch", async () => {
  const previous = globalThis.fetch,
    calls = [];
  try {
    globalThis.fetch = async (url, init) => {
      calls.push({ url: String(url), init });
      if (String(url).endsWith("/files/upload")) {
        assert.equal(init.body.get("purpose"), "avatar");
        assert.ok(init.body.get("file") instanceof File);
        return Response.json({ id: "owned-avatar" });
      }
      const body = JSON.parse(init.body);
      assert.equal(body.avatar_file_id, "owned-avatar");
      assert.equal("avatar" in body, false);
      assert.equal(init.headers.Authorization, "Bearer guild_fixture");
      return Response.json({ id: "member", ...body });
    };
    const client = new GuildApiClient("https://api.invalid/v1/guild");
    client.token = "guild_fixture";
    client.profile = { id: "member" };
    const result = await new PortalRepository(client).save(
      "dc_profiles",
      {
        display_name: "Changed",
        avatar: new File(["synthetic"], "avatar.png", { type: "image/png" }),
      },
      "member",
    );
    assert.equal(result.error, null);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].url, "https://api.invalid/v1/guild/me/profile");
    assert.equal(calls[1].init.method, "PATCH");
  } finally {
    globalThis.fetch = previous;
  }
});
test("removing avatar clears canonical file reference and never sends raw legacy upload field", async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.avatar_file_id, null);
      assert.equal("avatar" in body, false);
      return Response.json({ id: "member", ...body });
    };
    const client = new GuildApiClient("https://api.invalid/v1/guild");
    client.profile = { id: "member" };
    assert.equal(
      (
        await new PortalRepository(client).save(
          "dc_profiles",
          { avatar: null, avatar_url: "" },
          "member",
        )
      ).error,
      null,
    );
  } finally {
    globalThis.fetch = previous;
  }
});
test("failed image upload never submits profile mutation and unsupported collection cannot reach backend", async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return Response.json({ code: "invalid_image" }, { status: 400 });
    };
    const client = new GuildApiClient("https://api.invalid/v1/guild");
    client.profile = { id: "member" };
    const repo = new PortalRepository(client);
    assert.ok(
      (
        await repo.save(
          "dc_profiles",
          { avatar: new File(["bad"], "bad.png", { type: "image/png" }) },
          "member",
        )
      ).error,
    );
    assert.equal(calls, 1);
    assert.ok((await repo.list("arbitrary_table")).error);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = previous;
  }
});

test("public achievement adapter respects strict existing pagination contract", async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      const query = new URL(url).searchParams;
      assert.equal(query.has("sort"), false);
      assert.equal(query.get("limit"), "100");
      return Response.json({ items: [] });
    };
    const repo = new PortalRepository(
      new GuildApiClient("https://api.invalid/v1/guild"),
    );
    assert.equal(
      (await repo.list("dc_achievements_public", { sort: "name" })).error,
      null,
    );
  } finally {
    globalThis.fetch = previous;
  }
});
