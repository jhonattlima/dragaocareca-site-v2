import test from "node:test";
import assert from "node:assert/strict";
import { onGame, sendMove } from "../../src/guild/games/client.ts";
const previousFetch = globalThis.fetch,
  previousDocument = globalThis.document;
const play = () => ({
  game: "palavra",
  day: "2026-11-25",
  version: 0,
  view: { word: "", guesses: [] },
  finished: false,
  score: 0,
  total: 6,
  xp: 0,
  last: null,
});
function mount(value = play()) {
  const root = { dataset: { play: JSON.stringify(value) } };
  globalThis.document = { querySelector: () => root, addEventListener() {} };
  onGame("palavra", () => {});
}
test.after(() => {
  globalThis.fetch = previousFetch;
  globalThis.document = previousDocument;
});
test("game move carries server day/version and advances only from validated response", async () => {
  mount();
  const requests = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    requests.push(body);
    return Response.json({ ...play(), version: body.expectedVersion + 1 });
  };
  assert.equal((await sendMove("palavra", { guess: "DRAGAO" })).version, 1);
  assert.equal((await sendMove("palavra", { guess: "MAGIAS" })).version, 2);
  assert.equal(requests[0].expectedVersion, 0);
  assert.equal(requests[1].expectedVersion, 1);
  assert.equal(requests[0].day, "2026-11-25");
  assert.match(requests[0].requestId, /^[a-f0-9-]{36}$/);
  assert.notEqual(requests[0].requestId, requests[1].requestId);
});
test("ambiguous network retry reuses request identity instead of rolling or paying again", async () => {
  mount();
  const requests = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    if (requests.length === 1) throw new TypeError("synthetic connection loss");
    return Response.json({ ...play(), version: 1 });
  };
  await assert.rejects(
    () => sendMove("palavra", { guess: "DRAGAO" }),
    /mesma jogada/,
  );
  const result = await sendMove("palavra", { guess: "DRAGAO" });
  assert.equal(result.version, 1);
  assert.deepEqual(requests[0], requests[1]);
});
test("unknown server outcome prevents replacing the pending move with another guess", async () => {
  mount();
  let requests = 0;
  globalThis.fetch = async () => {
    requests++;
    return Response.json({ error: "Synthetic unavailable" }, { status: 503 });
  };
  await assert.rejects(() => sendMove("palavra", { guess: "DRAGAO" }));
  await assert.rejects(
    () => sendMove("palavra", { guess: "MAGIAS" }),
    /anterior/,
  );
  assert.equal(requests, 1);
});
test("stale version is surfaced without inventing a new current state", async () => {
  mount();
  const requests = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    return Response.json(
      { error: "Outra aba atualizou. Recarregue a página." },
      { status: 409 },
    );
  };
  await assert.rejects(
    () => sendMove("palavra", { guess: "DRAGAO" }),
    /Recarregue/,
  );
  await assert.rejects(
    () => sendMove("palavra", { guess: "MAGIAS" }),
    /Recarregue/,
  );
  assert.equal(requests[0].expectedVersion, 0);
  assert.equal(requests[1].expectedVersion, 0);
});
