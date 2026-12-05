// What the room keeps across restarts (boards and last positions): JSON files in the TAVERNA_DATA folder,
// when it is set. Without it everything stays in memory and a restart starts clean.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const folder = () => process.env.TAVERNA_DATA?.trim() || null;
const timers = new Map<string, NodeJS.Timeout>();
const pending = new Map<string, () => unknown>();

export function load<T>(name: string, fallback: T): T {
  const dir = folder();
  if (!dir) return fallback;
  try { return JSON.parse(readFileSync(path.join(dir, `${name}.json`), 'utf8')) as T; } catch { return fallback; }
}

// Coalesce at most one second (continuous walking must not postpone writes forever).
export function save(name:string,value:()=>unknown) {
  if(!folder())return;
  pending.set(name,value);
  if(timers.has(name))return;
  timers.set(name,setTimeout(()=>flush(name),1000).unref());
}
export function flush(name:string) {
  clearTimeout(timers.get(name));timers.delete(name);
  const value=pending.get(name),dir=folder();if(!value||!dir)return;
  try {
    mkdirSync(dir,{recursive:true});const file=path.join(dir,`${name}.json`);
    writeFileSync(`${file}.tmp`,JSON.stringify(value()));renameSync(`${file}.tmp`,file);pending.delete(name);
  } catch(error) {console.error(`[taverna] não deu para guardar ${name}: ${(error as Error).message}`);}
}

// Called after rooms finish onLeave/onDispose; persistence failures must fail shutdown.
export function flushAll() {
  for (const name of pending.keys()) flush(name);
  if (pending.size) throw new Error('[taverna] encerramento com dados ainda não gravados');
}
