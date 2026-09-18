import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Game, MemberEntry } from './types';

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const DATA_FILE = path.join(DATA_DIR, 'entries.json');

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function isSeed(entry: MemberEntry): boolean {
  return entry.id.startsWith('seed-');
}

async function readAll(): Promise<MemberEntry[]> {
  try {
    const raw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as MemberEntry[];
    if (!Array.isArray(parsed)) {
      await persist([]);
      return [];
    }
    if (parsed.some(isSeed)) {
      const cleaned = parsed.filter((entry) => !isSeed(entry));
      await persist(cleaned);
      return cleaned;
    }
    return parsed;
  } catch {
    await persist([]);
    return [];
  }
}

async function persist(entries: MemberEntry[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(entries, null, 2), 'utf8');
  await rename(tmp, DATA_FILE);
}

export function listEntries(): Promise<MemberEntry[]> {
  return enqueue(async () => [...(await readAll())].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}

export function getEntry(id: string): Promise<MemberEntry | null> {
  return enqueue(async () => (await readAll()).find((entry) => entry.id === id) ?? null);
}

export function addEntry(input: { name: string; photo?: string | null; games: Game[] }): Promise<MemberEntry> {
  return enqueue(async () => {
    const entries = await readAll();
    const entry: MemberEntry = {
      id: crypto.randomUUID(),
      name: input.name.trim(),
      photo: input.photo ?? null,
      games: input.games,
      createdAt: new Date().toISOString(),
    };
    entries.push(entry);
    await persist(entries);
    return entry;
  });
}

export function updateEntry(
  id: string,
  input: { name: string; photo?: string | null; games: Game[] },
): Promise<MemberEntry | null> {
  return enqueue(async () => {
    const entries = await readAll();
    const index = entries.findIndex((entry) => entry.id === id);
    if (index < 0) return null;
    const updated: MemberEntry = {
      ...entries[index],
      name: input.name.trim(),
      photo: input.photo ?? null,
      games: input.games,
    };
    entries[index] = updated;
    await persist(entries);
    return updated;
  });
}

export function deleteEntry(id: string): Promise<boolean> {
  return enqueue(async () => {
    const entries = await readAll();
    const next = entries.filter((entry) => entry.id !== id);
    if (next.length === entries.length) return false;
    await persist(next);
    return true;
  });
}
