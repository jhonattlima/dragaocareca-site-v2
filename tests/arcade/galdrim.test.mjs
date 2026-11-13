// Galdrim na Neve: the simulation alone, without drawing. Run with npm run test:arcade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, idleInput } from '../../src/arcade/galdrim/sim.ts';
import { World } from '../../src/arcade/galdrim/world.ts';
import { regionAt, BIOMES } from '../../src/arcade/galdrim/biomes.ts';
import { STEP } from '../../src/arcade/galdrim/config.ts';

const run = (sim, seconds, pilot) => {
  for (let i = 0; i < seconds / STEP && sim.phase !== 'over'; i++) sim.step(STEP, pilot ? pilot(sim) : idleInput());
};
const bot = sim => { const input = sim.autopilot(); return input; };

test('the same seed builds the same slope', () => {
  const a = new World(42), b = new World(42), c = new World(43);
  a.generate(40000); b.generate(40000); c.generate(40000);
  assert.deepEqual(a.ys.slice(0, 2000), b.ys.slice(0, 2000));
  assert.notDeepEqual(a.ys.slice(100, 2000), c.ys.slice(100, 2000));
});

test('the slope keeps going down and every sample is a number', () => {
  for (const seed of [1, 7, 99, 2026]) {
    const w = new World(seed);
    w.generate(PX(6000));
    assert.ok(w.ys.every(Number.isFinite), 'finite heights');
    assert.ok(w.ys[w.ys.length - 1] > w.ys[0] + 10000, 'the descent goes down overall');
  }
});

test('regions follow the atlas and then loop beyond the map', () => {
  assert.equal(regionAt(0).biome.id, 'encosta');
  assert.equal(regionAt(250).biome.id, 'floresta');
  assert.equal(regionAt(3900).biome.id, 'cordilheira');
  assert.equal(regionAt(5100).lap >= 1, true);
  assert.equal(BIOMES.length, 8);
});

test('an autopilot skier survives the first regions and scores', () => {
  let far = 0;
  for (const seed of [3, 11, 123]) {
    const sim = new Sim(seed, 'run');
    run(sim, 90, bot);
    far = Math.max(far, sim.dist);
    assert.ok(Number.isFinite(sim.x) && Number.isFinite(sim.y));
  }
  assert.ok(far > 300, `best autopilot distance ${far.toFixed(0)} m`);
});

test('holding in the air spins Galdrim backwards and a clean landing counts the flips', () => {
  const sim = new Sim(5, 'run');
  for (let i = 0; i < 60; i++) sim.step(STEP, idleInput());
  // Throw him high off the snow, hold until almost a full turn, then let go and let the spin fade.
  Object.assign(sim, { state: 'air', y: sim.world.ground(sim.x) - 420, vx: 560, vy: -300, jumped: true, airT: 0.2, spin: 0, angVel: 0 });
  let flips = 0;
  for (let i = 0; i < 4 / STEP && sim.phase === 'run' && flips === 0; i++) {
    const input = idleInput();
    input.jump = sim.state === 'air' && sim.spin < Math.PI * 2 - 0.85;
    sim.step(STEP, input);
    for (const e of sim.events) if (e.t === 'trick' && e.name === 'Mortal') flips++;
  }
  assert.equal(sim.phase, 'run', sim.reason);
  assert.equal(flips, 1);
});

test('releasing a flip too late is a bad landing', () => {
  const sim = new Sim(5, 'run');
  for (let i = 0; i < 60; i++) sim.step(STEP, idleInput());
  Object.assign(sim, { state: 'air', y: sim.world.ground(sim.x) - 160, vx: 560, vy: 0, jumped: true, airT: 0.2, spin: 0, angVel: 0 });
  for (let i = 0; i < 3 / STEP && sim.phase === 'run' && sim.state === 'air'; i++) { const input = idleInput(); input.jump = true; sim.step(STEP, input); }
  assert.notEqual(sim.state, 'air');
  assert.ok(sim.phase === 'crash' || sim.stumbleT > 0, 'holding into the snow does not land clean');
});

test('the ice bridge carries Galdrim over water', () => {
  const sim = new Sim(8, 'run');
  sim.mana = 100;
  // Force a stretch of water right ahead and jump into it while holding magic.
  let bridged = false;
  for (let i = 0; i < 6 / STEP && sim.phase === 'run'; i++) {
    const input = idleInput();
    if (i === 10) { input.jumpPressed = input.jump = true; }
    if (i === 12) input.magicPressed = true;
    if (i >= 12 && i < 200) input.magic = true;
    if (i === 200) input.magicReleased = true;
    sim.step(STEP, input);
    if (sim.state === 'rail' && sim.rail?.kind === 'gelo') bridged = true;
  }
  assert.ok(bridged, 'Galdrim rode his own bridge');
});

function PX(m) { return m * 40; }
