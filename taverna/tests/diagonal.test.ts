import test from 'node:test';
import assert from 'node:assert/strict';
import { V2_MAPS } from '../shared/map.ts';
import { compileMap, diagonalPath, DIRS, findPath, step, type Dir } from '../shared/movement.ts';

const map = compileMap(Object.values(V2_MAPS)[0]);
// An open cell: it and all eight around it walkable.
const open = (() => {
  for (let y = 1; y < 31; y++) for (let x = 1; x < 47; x++) {
    let free = true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) free &&= map.walkable(x + dx, y + dy) && !map.portalAt(x + dx, y + dy);
    if (free) return { x, y };
  }
  throw new Error('sem chão aberto');
})();
const at = { map: map.id, ...open, dir: 'up' as Dir };

test('diagonal: anda nos dois eixos e olha para a direção principal', () => {
  const next = step(map, at, 'down', 'left');
  assert.deepEqual([next.x, next.y, next.dir, next.moved], [open.x - 1, open.y + 1, 'down', true]);
  assert.equal(step(map, at, 'left', 'down').dir, 'left');
  // Two directions on the same axis are not a diagonal.
  assert.deepEqual([step(map, at, 'down', 'up').x, step(map, at, 'down', 'up').y], [open.x, open.y + 1]);
});

test('diagonal: contra a parede escorrega pelo eixo livre, sem cortar quina', () => {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
    if (!map.walkable(x, y) || map.portalAt(x, y)) continue;
    for (const [dir, side] of [['up', 'left'], ['down', 'right'], ['left', 'down'], ['right', 'up']] as [Dir, Dir][]) {
      const next = step(map, { x, y }, dir, side);
      if (next.map !== map.id || !next.moved) continue;
      assert.ok(map.walkable(next.x, next.y), `${x},${y} → ${next.x},${next.y}`);
      if (next.x !== x && next.y !== y) assert.ok(map.walkable(x + DIRS[dir].x, y + DIRS[dir].y) && map.walkable(x + DIRS[side].x, y + DIRS[side].y), `${x},${y}: cortou quina`);
    }
  }
});

test('clique: o caminho vira diagonais e chega ao mesmo lugar', () => {
  const target = { x: open.x + 1, y: open.y + 1 };
  const path = findPath(map, at, target), moves = diagonalPath(map, at, path);
  assert.ok(moves.length < path.length);
  let end = { ...at };
  for (const { dir, side } of moves) end = { ...end, ...step(map, end, dir, side) };
  assert.deepEqual([end.x, end.y], [target.x, target.y]);
});
