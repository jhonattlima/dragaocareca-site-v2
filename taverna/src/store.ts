// What the room keeps across restarts (the notes on the boards): JSON files in the TAVERNA_DATA folder,
// when it is set. Without it everything stays in memory and a restart starts clean.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const folder = () => process.env.TAVERNA_DATA?.trim() || null;
const timers = new Map<string, NodeJS.Timeout>();

export function load<T>(name: string, fallback: T): T {
  const dir = folder();
  if (!dir) return fallback;
  try { return JSON.parse(readFileSync(path.join(dir, `${name}.json`), 'utf8')) as T; } catch { return fallback; }
}

// Writes a second after the last change, through a temporary file, so a crash never leaves half a file.
export function save(name: string, value: () => unknown) {
  const dir = folder();
  if (!dir) return;
  clearTimeout(timers.get(name));
  timers.set(name, setTimeout(() => {
    timers.delete(name);
    try {
      mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `${name}.json`);
      writeFileSync(`${file}.tmp`, JSON.stringify(value()));
      renameSync(`${file}.tmp`, file);
    } catch (error) {
      console.error(`[taverna] não deu para guardar ${name}: ${(error as Error).message}`);
    }
  }, 1000).unref());
}
