// Missions, three at a time in a fixed ladder, and the records kept on this device.
import type { Stats } from './sim.ts';

export type RunResult = { stats: Stats; dist: number; points: number };
export type Mission = { id: string; text: string; goal: number; value: (r: RunResult) => number };

const reached = (name: string) => (r: RunResult) => (r.stats.regions.includes(name) ? 1 : 0);

export const MISSIONS: Mission[] = [
  { id: 'dist-300', text: 'Desça 300 m', goal: 300, value: r => r.dist },
  { id: 'flip-1', text: 'Dê um mortal para trás', goal: 1, value: r => r.stats.maxFlips },
  { id: 'crystals-15', text: 'Pegue 15 cristais numa descida', goal: 15, value: r => r.stats.crystals },
  { id: 'floresta', text: 'Chegue à Floresta Invernal', goal: 1, value: reached('Floresta Invernal') },
  { id: 'shatter-1', text: 'Estilhace um obstáculo com magia', goal: 1, value: r => r.stats.shatters },
  { id: 'perfect-3', text: 'Faça 3 pousos perfeitos', goal: 3, value: r => r.stats.perfects },
  { id: 'grind-1', text: 'Deslize 1 segundo num tronco ou muro', goal: 1, value: r => r.stats.grindTime },
  { id: 'lago', text: 'Chegue ao Lago de Vidro', goal: 1, value: reached('Lago de Vidro') },
  { id: 'bridge-water', text: 'Atravesse água numa Ponte de Gelo', goal: 1, value: r => r.stats.bridgeOverWater },
  { id: 'flip-2', text: 'Acerte um mortal duplo', goal: 2, value: r => r.stats.maxFlips },
  { id: 'chain-4', text: 'Encadeie 4 manobras (Aura de Inverno)', goal: 4, value: r => r.stats.bestChain },
  { id: 'ruinas', text: 'Chegue às Ruínas sob a Neve', goal: 1, value: reached('Ruínas sob a Neve') },
  { id: 'rune-2', text: 'Pegue 2 runas', goal: 2, value: r => r.stats.runes },
  { id: 'near-3', text: 'Passe rente a 3 obstáculos', goal: 3, value: r => r.stats.nearMisses },
  { id: 'combo-800', text: 'Feche um combo de 800 pontos', goal: 800, value: r => r.stats.bestCombo },
  { id: 'vila', text: 'Chegue à Vila da Tundra', goal: 1, value: reached('Vila da Tundra') },
  { id: 'snowman', text: 'Estilhace um boneco de neve careca', goal: 1, value: r => r.stats.shattered.boneco ?? 0 },
  { id: 'rare-1', text: 'Pegue um cristal raro', goal: 1, value: r => r.stats.rares },
  { id: 'bear-escape', text: 'Fuja do urso no Vale dos Ursos', goal: 1, value: r => (r.stats.bearEscaped ? 1 : 0) },
  { id: 'bear-freeze', text: 'Congele o urso com um Estilhaço', goal: 1, value: r => (r.stats.bearFrozen ? 1 : 0) },
  { id: 'flip-3', text: 'Acerte um mortal triplo', goal: 3, value: r => r.stats.maxFlips },
  { id: 'baia', text: 'Chegue à Baía Turquesa', goal: 1, value: reached('Baía Turquesa') },
  { id: 'grind-3', text: 'Some 3 segundos de grind numa descida', goal: 3, value: r => r.stats.grindTime },
  { id: 'points-5000', text: 'Faça 5.000 pontos', goal: 5000, value: r => r.points },
  { id: 'cordilheira', text: 'Chegue à Cordilheira Branca', goal: 1, value: reached('Cordilheira Branca') },
  { id: 'avalanche', text: 'Vença a avalanche', goal: 1, value: r => (r.stats.avalancheEscaped ? 1 : 0) },
  { id: 'combo-3000', text: 'Feche um combo de 3.000 pontos', goal: 3000, value: r => r.stats.bestCombo },
  { id: 'dist-5000', text: 'Passe dos 5.000 m e saia do mapa', goal: 5000, value: r => r.dist },
];

export type Progress = { done: string[] };
export const ACTIVE = 3;

export function activeMissions(p: Progress) {
  return MISSIONS.filter(m => !p.done.includes(m.id)).slice(0, ACTIVE);
}

/** Marks what this run achieved among the active missions; the next ones on the ladder take their place. */
export function settleMissions(p: Progress, r: RunResult) {
  const completed = activeMissions(p).filter(m => m.value(r) >= m.goal);
  return { completed, progress: { done: [...p.done, ...completed.map(m => m.id)] } };
}

export type Records = { best: number; bestM: number; runs: number; day: string; dayBest: number; dayM: number };
export const freshRecords = (): Records => ({ best: 0, bestM: 0, runs: 0, day: '', dayBest: 0, dayM: 0 });

export function settleRecords(rec: Records, r: RunResult, daily: boolean, day: string) {
  const next = { ...rec, runs: rec.runs + 1 };
  if (next.day !== day) { next.day = day; next.dayBest = 0; next.dayM = 0; }
  const record = r.points > rec.best;
  next.best = Math.max(rec.best, r.points);
  next.bestM = Math.max(rec.bestM, Math.floor(r.dist));
  let dayRecord = false;
  if (daily) { dayRecord = r.points > next.dayBest; next.dayBest = Math.max(next.dayBest, r.points); next.dayM = Math.max(next.dayM, Math.floor(r.dist)); }
  return { records: next, record, dayRecord };
}
