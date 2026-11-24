import test from "node:test";
import assert from "node:assert/strict";
import {
  createGuildPublicClient,
  guildBaseUrl,
  guildImageUrl,
} from "../../compartilhado/guild-api.ts";
const member = (id) => ({
  id,
  display_name: "Member " + id,
  slug: "member-" + id,
  character_name: null,
  role_name: "Guilder",
  is_host: false,
  support_months: 4,
  avatar_url: "/v1/guild/public/files/avatar",
});
test("Guild uses admin-api paginated contracts, aggregates every page and deduplicates concurrent requests", async () => {
  const calls = [];
  const client = createGuildPublicClient(
    "https://api.example/v1/guild",
    async (url, options) => {
      calls.push(String(url));
      assert.equal(options.headers, undefined);
      assert.equal(options.redirect, "error");
      const u = new URL(url);
      const offset = Number(u.searchParams.get("offset"));
      return Response.json({
        items:
          offset === 0
            ? Array.from({ length: 100 }, (_, i) => member(String(i)))
            : [member("last")],
        limit: 100,
        offset,
      });
    },
  );
  const [a, b] = await Promise.all([
    client.list("members"),
    client.list("members"),
  ]);
  assert.deepEqual(a, b);
  assert.equal(a.items.length, 101);
  assert.equal(calls.length, 2);
  assert.ok(
    calls.every((u) =>
      u.startsWith("https://api.example/v1/guild/public/members?"),
    ),
  );
  assert.equal(
    a.items[0].avatar_url,
    "https://api.example/v1/guild/public/files/avatar",
  );
  await client.list("members");
  assert.equal(calls.length, 2);
});
test("malformed refresh retains last valid values and never substitutes an empty successful roster", async () => {
  let clock = 0,
    fail = false;
  const client = createGuildPublicClient(
    "https://api.example/v1/guild",
    async () =>
      Response.json({
        items: [fail ? { id: "invalid" } : member("one")],
        limit: 100,
        offset: 0,
      }),
    () => clock,
  );
  const first = await client.list("members");
  clock = 61000;
  fail = true;
  const stale = await client.list("members");
  assert.deepEqual(stale.items, first.items);
  assert.equal(stale.available, true);
  assert.equal(stale.stale, true);
});
test("empty catalog is distinguished from an unavailable backend and a legacy PocketBase response is rejected", async () => {
  const empty = createGuildPublicClient(
    "https://api.example/v1/guild",
    async () => Response.json({ items: [], limit: 100, offset: 0 }),
  );
  assert.deepEqual(await empty.list("films"), {
    items: [],
    available: true,
    stale: false,
  });
  const legacy = createGuildPublicClient(
    "https://api.example/v1/guild",
    async () => Response.json([member("one")]),
  );
  assert.deepEqual(await legacy.list("members"), {
    items: [],
    available: false,
    stale: false,
  });
});
test("game availability cannot be enabled by an individual catalog entry alone", async () => {
  const client = createGuildPublicClient(
    "https://api.example/v1/guild",
    async () =>
      Response.json({
        items: [
          {
            key: "palavra",
            title: "Palavra",
            cadence: "daily",
            playable: true,
          },
        ],
        gameplayAvailable: false,
      }),
  );
  assert.equal((await client.games()).items[0].playable, false);
});
test("Guild-wide and game-specific achievements remain distinct; unsafe images are dropped", async () => {
  const badge = {
    id: "badge",
    name: "Badge",
    description: null,
    category: null,
    rarity: "Comum",
    scope: "game",
    game_key: "palavra",
    image_url: "javascript:alert(1)",
    badge_image_url: null,
  };
  const client = createGuildPublicClient(
    "https://api.example/v1/guild",
    async () => Response.json({ items: [badge], limit: 100, offset: 0 }),
  );
  const result = await client.list("achievements");
  assert.equal(result.items[0].scope, "game");
  assert.equal(result.items[0].game_key, "palavra");
  assert.equal(result.items[0].image_url, null);
  assert.equal(
    guildImageUrl(
      "https://user:password@example.test/private",
      "https://api.example",
    ),
    null,
  );
  assert.throws(
    () => guildBaseUrl("https://user:password@example.test"),
    /Invalid/,
  );
});
test("duplicated pagination fails rather than looping or repeating member cards", async () => {
  const client = createGuildPublicClient(
    "https://api.example/v1/guild",
    async () =>
      Response.json({
        items: Array.from({ length: 100 }, () => member("same")),
        limit: 100,
        offset: 0,
      }),
  );
  assert.equal((await client.list("members")).available, false);
});
