import test from "node:test";
import assert from "node:assert/strict";
import {
  manualManagement,
  manualQuestPayload,
  manualProjection,
} from "../../src/portal/manual-quests.ts";
test("quest edits strip read-only legacy fields and use explicit canonical PATCH", async () => {
  const calls = [];
  const client = {
    send: async (path, options) => {
      calls.push({ path, options });
      return { ok: true };
    },
  };
  await manualManagement(client, "save-quest", {
    id: "quest one",
    title: "Quest",
    published: false,
    created: "old",
    image: "old.webp",
    member_id: "other",
    xp: 10,
  });
  assert.equal(calls[0].path, "/manual-quests/quest%20one");
  assert.equal(calls[0].options.method, "PATCH");
  assert.deepEqual(calls[0].options.body, {
    title: "Quest",
    published: false,
    xp: 10,
  });
  assert.deepEqual(manualQuestPayload({ id: "a", image_file_id: null }), {
    image_file_id: null,
  });
});
test("quest board paginates canonical endpoints and projects dates and private attachment references", async () => {
  const calls = [];
  const client = {
    send: async (path) => {
      calls.push(path);
      return {
        items: [
          {
            id: "one",
            created_at: "today",
            member_id: "owner",
            photo_file_id: "private",
          },
        ],
      };
    },
  };
  const result = await manualManagement(client, "quests");
  assert.equal(result.submissions[0].profile_id, "owner");
  assert.equal(result.submissions[0].created, "today");
  assert.equal(result.submissions[0].photo, "private");
  assert.equal(
    calls.some((path) => path.includes("/api/dc/")),
    false,
  );
  assert.equal(manualProjection({ published: false }).published, false);
});
test("submission and reversal never trust caller XP or owner", async () => {
  const calls = [];
  const client = {
    send: async (path, options) => {
      calls.push({ path, options });
      return {};
    },
  };
  await manualManagement(client, "submit", {
    quest: "q",
    text: "proof",
    photo_file_id: "owned",
    xp: 9000,
    member_id: "victim",
  });
  assert.deepEqual(calls[0].options.body, {
    quest: "q",
    text: "proof",
    photo_file_id: "owned",
  });
  await manualManagement(client, "revoke", {
    id: "s",
    reason: "invalid",
    xp: -9000,
  });
  assert.deepEqual(calls[1].options.body, { reason: "invalid" });
});
