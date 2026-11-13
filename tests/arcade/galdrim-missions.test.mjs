// Galdrim na Neve: the mission ladder and the records kept on the device. Run with npm run test:arcade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, ACTIVE, activeMissions, settleMissions, freshRecords, settleRecords } from '../../src/arcade/galdrim/missions.ts';
import { BIOMES } from '../../src/arcade/galdrim/biomes.ts';

const stats = (over = {}) => ({
  maxFlips: 0, flips: 0, perfects: 0, grindTime: 0, bridges: 0, bridgeOverWater: 0, shatters: 0, shattered: {}, nearMisses: 0,
  bestCombo: 0, bestChain: 0, crystals: 0, rares: 0, runes: 0, regions: ['Encosta de Nivária'], bearEscaped: false, bearFrozen: false,
  avalancheEscaped: false, longAirs: 0, stumbles: 0, maxSpeed: 0, auras: 0, ...over,
});
const run = (over = {}, dist = 0, points = 0) => ({ stats: stats(over), dist, points });

test('mission ids are unique, places are on the map and an empty run completes nothing', () => {
  assert.equal(new Set(MISSIONS.map(m => m.id)).size, MISSIONS.length);
  const names = new Set(BIOMES.map(b => b.name));
  for (const m of MISSIONS) {
    const place = m.text.match(/^Chegue (?:à|ao|às|aos) (.+)$/)?.[1];
    if (place) assert.ok(names.has(place), `${m.id} names a real region: ${place}`);
    assert.ok(m.value(run()) < m.goal, `${m.id} is not done by an empty run`);
  }
});

test('three missions at a time, in ladder order', () => {
  const first = activeMissions({ done: [] });
  assert.equal(first.length, ACTIVE);
  assert.deepEqual(first.map(m => m.id), MISSIONS.slice(0, ACTIVE).map(m => m.id));
  assert.equal(activeMissions({ done: MISSIONS.map(m => m.id) }).length, 0);
});

test('a run completes only active missions, and the next ones move up', () => {
  // Enough distance for dist-300 and a region far down the ladder that is not active yet.
  const r = run({ maxFlips: 1, regions: ['Encosta de Nivária', 'Lago de Vidro'] }, 320, 900);
  const { completed, progress } = settleMissions({ done: [] }, r);
  assert.deepEqual(completed.map(m => m.id), ['dist-300', 'flip-1']);
  assert.deepEqual(progress.done, ['dist-300', 'flip-1']);
  assert.deepEqual(activeMissions(progress).map(m => m.id), ['crystals-15', 'floresta', 'shatter-1']);
  // Nothing new: progress stays as it was.
  const again = settleMissions(progress, run());
  assert.equal(again.completed.length, 0);
  assert.deepEqual(again.progress.done, progress.done);
});

test('records keep the best run and reset the daily best on a new day', () => {
  let rec = freshRecords();
  let out = settleRecords(rec, run({}, 812.7, 1500), true, '2026-11-12');
  assert.equal(out.record, true);
  assert.equal(out.dayRecord, true);
  assert.deepEqual(out.records, { best: 1500, bestM: 812, runs: 1, day: '2026-11-12', dayBest: 1500, dayM: 812 });
  rec = out.records;

  out = settleRecords(rec, run({}, 400, 900), false, '2026-11-12');
  assert.equal(out.record, false);
  assert.equal(out.dayRecord, false);
  assert.equal(out.records.dayBest, 1500, 'a free run leaves the daily best alone');
  assert.equal(out.records.runs, 2);
  rec = out.records;

  out = settleRecords(rec, run({}, 300, 600), true, '2026-11-13');
  assert.equal(out.record, false, 'below the all-time best');
  assert.equal(out.dayRecord, true, 'first run of a new day is the day record');
  assert.equal(out.records.dayBest, 600);
  assert.equal(out.records.best, 1500);
});
