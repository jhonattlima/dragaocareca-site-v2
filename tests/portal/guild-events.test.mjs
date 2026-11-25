import test from "node:test";
import assert from "node:assert/strict";
import { eventManagement } from "../../src/portal/event-management.ts";
test("event edits send only canonical definition and item fields", async () => {
  let call;
  const client = {
    send: async (path, options) => {
      call = { path, options };
      return {};
    },
  };
  await eventManagement(client, "save-event", {
    id: "event",
    title: "Hunt",
    published: false,
    items: [{ id: "old", scroll: "s", object_id: "o", first_profile: "spoof" }],
    first_profile: "spoof",
  });
  assert.equal(call.path, "/events/event");
  assert.equal(call.options.method, "PATCH");
  assert.deepEqual(call.options.body, {
    title: "Hunt",
    published: false,
    items: [{ scroll: "s", object_id: "o" }],
  });
});
test("management projection preserves boolean flags and maps canonical audit ownership", async () => {
  const client = {
    send: async (path) => {
      assert.equal(path, "/admin/events/overview");
      return {
        catalog: {},
        scrolls: [{ id: "s", archived: false, created_at: "now" }],
        events: [],
        items: [],
        finds: [],
        quests: [],
        submissions: [],
        audit: [{ actor_id: "admin", target_id: "target", created_at: "then" }],
      };
    },
  };
  const result = await eventManagement(client, "admin");
  assert.equal(result.scrolls[0].archived, false);
  assert.equal(result.scrolls[0].created, "now");
  assert.equal(result.audit[0].actor, "admin");
  assert.equal(result.audit[0].target, "target");
});
