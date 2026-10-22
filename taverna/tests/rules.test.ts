import test from 'node:test';
import assert from 'node:assert/strict';
import { SEDE } from '../shared/map.ts';
import { compileMap, DIRS, findPath, step, type Dir, type Step } from '../shared/movement.ts';
import { readTicket, signTicket, tavernSecret } from '../shared/ticket.ts';

const map = compileMap(SEDE);
const secret = 'segredo-de-teste-com-mais-de-32-caracteres';
const member = { id: 'abc123', name: 'Bron', species: 'Draconato', className: 'Bardo', emblem: 'trovador', level: 3 };
const walk = (from: { x: number; y: number }, dirs: Dir[]) => dirs.reduce<Step>((at, dir) => step(map, at, dir), { ...from, dir: 'up', moved: false, portal: null });

test('mapa: todas as linhas têm a mesma largura e os pontos especiais são andáveis', () => {
  assert.ok(SEDE.grid.every(row => row.length === SEDE.width));
  for (const spot of [...SEDE.spawns, ...SEDE.portals.flatMap(portal => [...portal.from, portal.to])]) assert.ok(map.walkable(spot.x, spot.y), `${spot.x},${spot.y}`);
  for (const key of new Set(SEDE.grid.join('').replaceAll('#', ''))) assert.ok(SEDE.areas[key], `área ${key} sem nome`);
});

test('mapa: do portão dá para chegar a todo ladrilho andável, contando os portais', () => {
  const seen = new Set<string>(), todo = [SEDE.spawns[0]];
  seen.add(`${todo[0].x},${todo[0].y}`);
  while (todo.length) {
    const at = todo.pop()!;
    for (const dir of Object.keys(DIRS) as Dir[]) {
      const next = step(map, at, dir);
      if (next.moved && !seen.has(`${next.x},${next.y}`)) { seen.add(`${next.x},${next.y}`); todo.push(next); }
    }
  }
  const walkable = SEDE.grid.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === '#' ? [] : [`${x},${y}`])));
  // Portal cells themselves are never stood on: stepping there lands you elsewhere.
  const portals = new Set(SEDE.portals.flatMap(portal => portal.from.map(spot => `${spot.x},${spot.y}`)));
  assert.deepEqual(walkable.filter(cell => !seen.has(cell) && !portals.has(cell)), []);
});

test('passo: parede só vira o rosto, chão anda, portal leva ao destino', () => {
  assert.deepEqual(step(map, { x: 19, y: 28 }, 'left'), { x: 19, y: 28, dir: 'left', moved: false, portal: null });
  assert.deepEqual(step(map, { x: 19, y: 28 }, 'up'), { x: 19, y: 27, dir: 'up', moved: true, portal: null });
  const inside = walk({ x: 19, y: 23 }, ['up', 'up']);
  assert.deepEqual([inside.x, inside.y, inside.dir], [17, 15, 'up']);
  assert.equal(inside.portal?.name, 'Porta da sede');
  assert.deepEqual([map.area(17, 15), map.area(19, 28), map.area(0, 0), map.area(-1, 5)], ['p', 'e', '', '']);
});

test('caminho: leva ao destino desviando de portais e para perto quando não dá para chegar', () => {
  const to = { x: 30, y: 24 };
  const path = findPath(map, { x: 19, y: 28 }, to);
  const end = walk({ x: 19, y: 28 }, path);
  assert.deepEqual([end.x, end.y], [to.x, to.y]);
  assert.ok(!path.some((_, i) => walk({ x: 19, y: 28 }, path.slice(0, i + 1)).portal), 'não atravessa portais no caminho');
  const door = walk({ x: 19, y: 28 }, findPath(map, { x: 19, y: 28 }, { x: 20, y: 21 }));
  assert.equal(door.portal?.name, 'Porta da sede', 'clicar no portal usa o portal');
  // A click on the roof: the walk ends as close to it as the paths outside allow (portals not taken).
  const roof = { x: 14, y: 18 }, distance = (x: number, y: number) => Math.abs(x - roof.x) + Math.abs(y - roof.y);
  const end2 = walk({ x: 19, y: 28 }, findPath(map, { x: 19, y: 28 }, roof));
  const outside = new Set(['19,28']), todo = [{ x: 19, y: 28 }];
  while (todo.length) {
    const at = todo.pop()!;
    for (const d of Object.values(DIRS)) {
      const x = at.x + d.x, y = at.y + d.y;
      if (map.walkable(x, y) && !map.portalAt(x, y) && !outside.has(`${x},${y}`)) { outside.add(`${x},${y}`); todo.push({ x, y }); }
    }
  }
  const closest = Math.min(...[...outside].map(cell => distance(...(cell.split(',').map(Number) as [number, number]))));
  assert.equal(end2.portal, null);
  assert.equal(distance(end2.x, end2.y), closest);
  assert.deepEqual(findPath(map, { x: 19, y: 28 }, { x: 19, y: 28 }), []);
});

test('ingresso: assinado vale uma vez por um minuto e não aceita adulteração', () => {
  const now = Date.now();
  const ticket = signTicket(member, secret, now);
  assert.deepEqual({ ...readTicket(ticket, secret, now), exp: 0, nonce: '' }, { ...member, exp: 0, nonce: '' });
  assert.equal(readTicket(ticket, 'outro-segredo-com-mais-de-32-caracteres!!', now), null);
  assert.equal(readTicket(ticket, secret, now + 61_000), null);
  const [body, signature] = ticket.split('.');
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), id: 'admin' })).toString('base64url');
  assert.equal(readTicket(`${forged}.${signature}`, secret, now), null);
  for (const junk of [undefined, '', 'a.b', `${ticket}.x`, 42]) assert.equal(readTicket(junk, secret, now), null);
  assert.equal(tavernSecret('curto'), null);
  assert.equal(tavernSecret(` ${secret} `), secret);
});
