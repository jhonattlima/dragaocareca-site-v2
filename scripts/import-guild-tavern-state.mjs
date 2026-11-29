import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
const names = [
  "murais.json",
  "v2-murais.json",
  "v2-murais-dias.json",
  "v2-positions.json",
];
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const hash = (b) => createHash("sha256").update(b).digest("hex");
const fail = (message) => {
  throw Error(message);
};
export function importTavernState({
  source,
  database,
  destination,
  apply = false,
}) {
  for (const value of [source, database, destination])
    if (!value || !path.isAbsolute(value))
      fail(
        "Explicit absolute source, database and destination paths are required",
      );
  source = fs.realpathSync(source);
  database = fs.realpathSync(database);
  destination = path.resolve(destination);
  if (
    destination === source ||
    destination.startsWith(source + path.sep) ||
    source.startsWith(destination + path.sep)
  )
    fail("Source and destination must be separate");
  if (fs.existsSync(destination) && fs.lstatSync(destination).isSymbolicLink())
    fail("Destination cannot be a symlink");
  const entries = fs.readdirSync(source);
  if (entries.some((name) => !names.includes(name)))
    fail("Source contains unsupported files; review before importing");
  if (!entries.length) fail("Source has no supported state");
  const db = new DatabaseSync(database, { readOnly: true });
  let members;
  try {
    members = new Set(
      db
        .prepare("SELECT id FROM guild_members")
        .all()
        .map((row) => String(row.id)),
    );
  } finally {
    db.close();
  }
  const files = [],
    counts = { positions: 0, notes: 0, dailyLimits: 0 },
    maps = {};
  for (const name of names.filter((name) => entries.includes(name))) {
    const filename = path.join(source, name),
      stat = fs.lstatSync(filename);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 2 * 1024 * 1024)
      fail("Invalid source file type or size");
    const bytes = fs.readFileSync(filename),
      value = JSON.parse(bytes.toString("utf8"));
    if (!object(value)) fail("State must be a JSON object");
    if (name === "v2-positions.json") {
      for (const [id, p] of Object.entries(value)) {
        if (
          !members.has(id) ||
          !object(p) ||
          typeof p.map !== "string" ||
          !Number.isInteger(p.x) ||
          !Number.isInteger(p.y) ||
          p.x < 0 ||
          p.y < 0 ||
          !["up", "down", "left", "right"].includes(p.dir) ||
          (p.seatId !== undefined && typeof p.seatId !== "string")
        )
          fail("Position has an unknown member or invalid shape");
        counts.positions++;
        maps[p.map] = (maps[p.map] || 0) + 1;
      }
    } else if (name.endsWith("-dias.json")) {
      for (const [key, day] of Object.entries(value)) {
        const at = key.lastIndexOf(":");
        if (
          at < 1 ||
          !members.has(key.slice(at + 1)) ||
          typeof day !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          new Date(day + "T00:00:00Z").toISOString().slice(0, 10) !== day
        )
          fail("Daily limit has an unknown member or invalid date");
        counts.dailyLimits++;
      }
    } else {
      for (const [board, notes] of Object.entries(value)) {
        if (!board || !Array.isArray(notes)) fail("Invalid board");
        const seen = new Set();
        for (const note of notes) {
          if (
            !object(note) ||
            !members.has(note.memberId) ||
            typeof note.id !== "string" ||
            !note.id ||
            seen.has(note.id) ||
            typeof note.text !== "string" ||
            note.text.length > 200 ||
            typeof note.name !== "string" ||
            note.name.length > 60 ||
            typeof note.emblem !== "string" ||
            !Number.isSafeInteger(note.at) ||
            note.at < 0
          )
            fail("Note has unknown owner, duplicate ID or invalid shape");
          seen.add(note.id);
          counts.notes++;
        }
      }
    }
    files.push({ name, bytes, sha256: hash(bytes) });
  }
  const exists = fs.existsSync(destination);
  if (
    exists &&
    (!fs.statSync(destination).isDirectory() ||
      files.some(
        (file) =>
          !fs.existsSync(path.join(destination, file.name)) ||
          fs.lstatSync(path.join(destination, file.name)).isSymbolicLink() ||
          hash(fs.readFileSync(path.join(destination, file.name))) !==
            file.sha256,
      ))
  )
    fail(
      "Destination already contains different or incomplete state; refusing overwrite",
    );
  let stage;
  try {
    if (apply && !exists) {
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      stage = fs.mkdtempSync(
        path.join(path.dirname(destination), ".tavern-import-"),
      );
      fs.chmodSync(stage, 0o700);
      for (const file of files) {
        if (hash(fs.readFileSync(path.join(source, file.name))) !== file.sha256)
          fail("Source changed during import");
        fs.writeFileSync(path.join(stage, file.name), file.bytes, {
          flag: "wx",
          mode: 0o600,
        });
      }
      fs.renameSync(stage, destination);
      stage = undefined;
    }
  } finally {
    if (stage) fs.rmSync(stage, { recursive: true, force: true });
  }
  return {
    dryRun: !apply,
    alreadyImported: exists,
    counts,
    maps,
    files: files.map(({ name, sha256, bytes }) => ({
      name,
      sha256,
      bytes: bytes.length,
    })),
    databaseReadOnly: true,
    sourceUntouched: true,
  };
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  try {
    const args = process.argv.slice(2),
      options = {};
    for (let n = 0; n < args.length; n++) {
      if (args[n] === "--apply") options.apply = true;
      else if (["--source", "--database", "--destination"].includes(args[n]))
        options[args[n].slice(2)] = args[++n];
      else fail("Unknown argument");
    }
    console.log(JSON.stringify(importTavernState(options), null, 2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
