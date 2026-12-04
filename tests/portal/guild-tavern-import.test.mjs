import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { tmpdir } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { importTavernState } from "../../scripts/import-guild-tavern-state.mjs";
test("Taverna state migration is read-only by default, atomic, repeatable and refuses overwrite or unknown owners", () => {
  const root = fs.mkdtempSync(path.join(tmpdir(), "guild-tavern-import-")),
    source = path.join(root, "source"),
    destination = path.join(root, "state"),
    database = path.join(root, "fixture.sqlite");
  try {
    fs.mkdirSync(source);
    const db = new DatabaseSync(database);
    db.exec(
      "CREATE TABLE guild_members(id TEXT PRIMARY KEY);INSERT INTO guild_members VALUES('fixture-member')",
    );
    db.close();
    const file = path.join(source, "v2-positions.json");
    fs.writeFileSync(
      file,
      JSON.stringify({
        "fixture-member": { map: "hall", x: 2, y: 3, dir: "down" },
      }),
    );
    const result = importTavernState({ source, database, destination });
    assert.equal(result.counts.positions, 1);
    assert.equal(fs.existsSync(destination), false);
    importTavernState({ source, database, destination, apply: true });
    assert.equal(fs.statSync(destination).mode & 0o777, 0o700);
    assert.equal(
      importTavernState({ source, database, destination, apply: true })
        .alreadyImported,
      true,
    );
    fs.writeFileSync(path.join(destination, "v2-positions.json"), "{}");
    assert.throws(
      () => importTavernState({ source, database, destination, apply: true }),
      /refusing overwrite/,
    );
    fs.writeFileSync(
      file,
      JSON.stringify({ unknown: { map: "hall", x: 2, y: 3, dir: "down" } }),
    );
    assert.throws(
      () =>
        importTavernState({
          source,
          database,
          destination: path.join(root, "another"),
          apply: true,
        }),
      /unknown member/,
    );
    assert.equal(fs.existsSync(path.join(root, "another")), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
