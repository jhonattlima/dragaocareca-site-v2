import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FIRST_MAP, MAPS, LEGACY_MAPS, IS_R02, mapImage } from '../shared/map.ts';
import { compileMaps, DIRS, findPath, step, type Dir, type Step } from '../shared/movement.ts';
import { readTicket, signTicket, tavernSecret } from '../shared/ticket.ts';
import { PROVISIONAL_SHEET, SHEETS, sheetFor } from '../shared/sprites.ts';
import { CHAT_MAX, cleanText, diceCommand, parseDice, roll, rollText } from '../shared/chat.ts';
import { BEBEHOLDER_REACTIONS, cuddleReaction, throwDart } from '../shared/things.ts';
import { youtubeId } from '../shared/cinema.ts';

const maps = compileMaps(MAPS);
const chegada = maps[FIRST_MAP];
const secret = 'segredo-de-teste-com-mais-de-32-caracteres';
const member = { id: 'abc123', name: 'Bron', species: 'Draconato', className: 'Bardo', emblem: 'trovador', level: 3 };
// Walks a list of steps from a cell, following doors into other maps.
const walk = (from: { map?: string; x: number; y: number }, dirs: Dir[]) =>
  dirs.reduce<Step>((at, dir) => step(maps[at.map], at, dir), { map: FIRST_MAP, ...from, dir: 'up', moved: false, portal: null });
const doorCells = (id: string) => new Set(maps[id].portals.flatMap(portal => portal.from.map(spot => `${spot.x},${spot.y}`)));
const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

test('mapas: 48 × 32 ladrilhos, com pintura, e portas que levam a chão livre de outro mapa', () => {
  for (const map of Object.values(maps)) {
    assert.equal(map.grid.length, 32, map.id);
    assert.ok(map.grid.every(row => row.length === 48), `${map.id}: linhas de larguras diferentes`);
    assert.ok(existsSync(new URL(`../../public${mapImage(map.id)}`, import.meta.url)), `${map.id}: falta a pintura`);
    for (const key of new Set(map.grid.join('').replaceAll('#', ''))) assert.ok(map.areaName(...cellOf(map.grid, key)), `${map.id}: área ${key} sem nome`);
    for (const portal of map.portals) {
      for (const spot of portal.from) assert.ok(map.walkable(spot.x, spot.y), `${map.id}: porta ${portal.name} em ${spot.x},${spot.y} fora do chão`);
      const there = maps[portal.to.map];
      assert.ok(there, `${map.id}: porta para ${portal.to.map}, que não existe`);
      assert.equal(portal.name, there.name, `${map.id}: a porta leva o nome do lugar aonde leva`);
      assert.ok(there.walkable(portal.to.x, portal.to.y) && !there.portalAt(portal.to.x, portal.to.y), `${map.id} → ${there.id}: chega fora do chão ou em cima de outra porta`);
      assert.ok(there.portals.some(back => back.to.map === map.id), `${there.id} não tem porta de volta para ${map.id}`);
    }
  }
  for (const spot of chegada.spawns ?? []) assert.ok(chegada.walkable(spot.x, spot.y) && !chegada.portalAt(spot.x, spot.y), `chegada em ${spot.x},${spot.y}`);
  assert.ok(chegada.spawns?.length);
});

test('mapas: do portão dá para chegar a todo ladrilho andável de todos os mapas, passando pelas portas', () => {
  // R09 moved the Jogos portal off the wall: the floor beside it is reachable now (the check below
  // covers every isolated corner, there or anywhere else).
  const start = chegada.spawns![0];
  const seen = new Set([`${FIRST_MAP}:${start.x},${start.y}`]), todo = [{ map: FIRST_MAP, ...start }];
  while (todo.length) {
    const at = todo.pop()!;
    for (const dir of Object.keys(DIRS) as Dir[]) {
      const next = step(maps[at.map], at, dir), key = `${next.map}:${next.x},${next.y}`;
      if (next.moved && !seen.has(key)) { seen.add(key); todo.push(next); }
    }
  }
  // Door cells themselves are never stood on: stepping there lands you elsewhere.
  for (const map of Object.values(maps)) {
    const doors = doorCells(map.id);
    const missed = map.grid.flatMap((row, y) => [...row].flatMap((cell, x) => (cell === '#' || doors.has(`${x},${y}`) || map.portals.some(p=>p.from.some(door=>Math.abs(door.x-x)+Math.abs(door.y-y)<=(map.doorReach??0))) || seen.has(`${map.id}:${x},${y}`) ? [] : [`${x},${y}`])));
    assert.deepEqual(missed, [], `${map.id}: ladrilhos que não dá para alcançar`);
  }
});

test('portas: quem atravessa uma porta segue andando para o mesmo lado e, dando meia-volta, volta por onde veio', () => {
  for (const map of Object.values(maps)) {
    for (const portal of map.portals) {
      const there = maps[portal.to.map], { dir } = portal.to, label = `${map.id} → ${there.id}`;
      for (const spot of portal.from) assert.ok(!map.walkable(spot.x + DIRS[dir].x, spot.y + DIRS[dir].y), `${label}: a porta não fica no fim do caminho para ${dir}`);
      assert.ok(step(there, portal.to, dir).moved, `${label}: quem continua andando para ${dir} dá de cara na parede`);
      let back: Step = { ...portal.to, moved: false, portal: null };
      for (let i = 0; i < 3 && back.map === there.id; i++) back = step(there, back, OPPOSITE[dir]);
      assert.equal(back.map, map.id, `${label}: meia-volta não leva de volta`);
      assert.ok(portal.from.some(spot => Math.abs(spot.x - back.x) + Math.abs(spot.y - back.y) <= 2), `${label}: volta longe da porta por onde saiu`);
    }
  }
});

test('assentos: andam-se como chão, sentam virado para o lado do banco e ficam na área ao redor', () => {
  const refeitorio = compileMaps(LEGACY_MAPS).refeitorio;
  assert.deepEqual([refeitorio.seat(10, 5), refeitorio.seat(10, 10), refeitorio.seat(10, 12), refeitorio.seat(10, 7)], ['down', 'up', null, null]);
  assert.ok(refeitorio.walkable(10, 5) && refeitorio.walkable(10, 10) && !refeitorio.walkable(10, 7), 'banco andável, mesa não');
  assert.equal(refeitorio.areaName(10, 5), 'Refeitório');
  assert.deepEqual([chegada.seat(17, 17), chegada.areaName(17, 17)], ['down', 'Entrada da sede']);
  const seats = Object.values(maps).reduce((sum,map)=>sum+(IS_R02?map.seats.length:map.grid.join('').replace(/[^v^]/g,'').length),0);
  assert.ok(seats >= (IS_R02 ? 24 : 100), `só ${seats} assentos`);
});

test('passo: parede só vira o rosto, chão anda, porta leva ao outro mapa e de volta', () => {
  assert.deepEqual(step(chegada, { x: 20, y: 29 }, 'left'), { map: FIRST_MAP, x: 20, y: 29, dir: 'left', moved: false, portal: null });
  assert.deepEqual(step(chegada, { x: 20, y: 29 }, 'up'), { map: FIRST_MAP, x: 20, y: 28, dir: 'up', moved: true, portal: null });
  const inside = walk({ x: 21, y: 18 }, IS_R02?['up']:['up','up']);
  assert.deepEqual([inside.map, inside.x, inside.y, inside.dir], ['hall', 24, 28, 'up']);
  assert.equal(inside.portal?.name, 'Hall de boas-vindas');
  const out = walk(inside, IS_R02?['down']:['down','down']);
  assert.deepEqual([out.map, out.x, out.y, out.dir], [FIRST_MAP, 21, 18, 'down']);
  assert.deepEqual([chegada.areaName(21, 18), chegada.areaName(9, 8), chegada.areaName(0, 0), chegada.areaName(-1, 5)], ['Entrada da sede', 'Horta e poço', '', '']);
  assert.equal(maps.hall.areaName(24, 22), 'Hall de boas-vindas');
});

test('caminho: leva ao destino desviando de portas e para perto quando não dá para chegar', () => {
  const from = { x: 20, y: 29 }, to = { x: 40, y: 19 };
  const path = findPath(chegada, from, to);
  const end = walk(from, path);
  assert.deepEqual([end.map, end.x, end.y], [FIRST_MAP, to.x, to.y]);
  assert.ok(!path.some((_, i) => walk(from, path.slice(0, i + 1)).portal), 'não atravessa portas no caminho');
  const door = walk(from, findPath(chegada, from, { x: 21, y: 16 }));
  assert.equal(door.map, 'hall', 'clicar na porta entra por ela');
  // A click on a roof: the walk ends as close to it as the paths outside allow (doors not taken).
  const roof = { x: 14, y: 10 }, distance = (x: number, y: number) => Math.abs(x - roof.x) + Math.abs(y - roof.y);
  const end2 = walk(from, findPath(chegada, from, roof));
  const outside = new Set([`${from.x},${from.y}`]), todo = [from];
  while (todo.length) {
    const at = todo.pop()!;
    for (const d of Object.values(DIRS)) {
      const x = at.x + d.x, y = at.y + d.y;
      if (chegada.walkable(x, y) && !chegada.transitionAt(x,y,at) && !outside.has(`${x},${y}`)) { outside.add(`${x},${y}`); todo.push({ x, y }); }
    }
  }
  const closest = Math.min(...[...outside].map(cell => distance(...(cell.split(',').map(Number) as [number, number]))));
  assert.equal(end2.portal, null);
  assert.equal(distance(end2.x, end2.y), closest);
  assert.deepEqual(findPath(chegada, from, from), []);
});

test('bonecos: cada personagem da lista tem a folha e o atlas, e o nome escolhe o boneco', () => {
  for (const name of [PROVISIONAL_SHEET, ...SHEETS]) {
    for (const file of [`${name}.png`, `${name}.json`]) assert.ok(existsSync(new URL(`../../public/taverna/sprites/${file}`, import.meta.url)), `falta ${file}`);
  }
  assert.deepEqual(['Molina', 'Galdrim', ' gáldrim ', 'Bron', ''].map(sheetFor), ['molina', 'galdrim', 'galdrim', PROVISIONAL_SHEET, PROVISIONAL_SHEET]);
});

test('coisas: cada uma tem nome único e dá para usar de um ladrilho alcançável ao lado dela', () => {
  const things = Object.values(maps).flatMap(map => (map.things ?? []).map(thing => ({ map, thing })));
  assert.equal(new Set(things.map(({ thing }) => thing.id)).size, things.length);
  for (const { map, thing } of things) {
    const doors = doorCells(map.id), { x, y, w, h } = thing.area;
    const cells: {x:number;y:number}[]=[];for(let Y=Math.floor(y)-1;Y<=Math.ceil(y+h);Y++)for(let X=Math.floor(x)-1;X<=Math.ceil(x+w);X++)cells.push({x:X,y:Y});
    assert.ok(cells.some(cell => map.walkable(cell.x, cell.y) && !doors.has(`${cell.x},${cell.y}`)), `${map.id}: ${thing.name} sem lugar para ficar`);
  }
  assert.deepEqual((IS_R02 ? [maps.hall.thingAt(16, 10)?.id, (maps.hall.thingAt(16, 12)?.kind==='ambiente'?null:maps.hall.thingAt(16, 12)), maps.jogos.thingAt(20, 17)?.id, maps.jogos.thingAt(31, 7)?.id] : [maps.hall.thingAt(8, 9)?.id, maps.hall.thingAt(8, 11), maps.jogos.thingAt(6, 7)?.id, maps.jogos.thingAt(23, 4)?.id]), ['livro-de-recados', null, 'mesa-de-dados', 'alvo-de-dardos']);
  const darts = (...values: number[]) => throwDart(() => values.shift()!);
  assert.deepEqual([darts(0.01), darts(0.1), darts(0.2), darts(0.5, 0.99, 0.05), darts(0.5, 0, 0.2), darts(0.5, 0.5, 0.9)].map(dart => dart.points), [0, 50, 25, 60, 2, 11]);
});

test('cinema: entende os links do YouTube', () => {
  const id = 'dQw4w9WgXcQ';
  const links = [id, `https://www.youtube.com/watch?v=${id}&t=42`, `youtu.be/${id}?si=abc`, `https://m.youtube.com/shorts/${id}`, `https://www.youtube-nocookie.com/embed/${id}`, `https://youtube.com/live/${id}`];
  assert.deepEqual(links.map(youtubeId), links.map(() => id));
  assert.deepEqual(['', 'abc', 'https://vimeo.com/123', `https://evil.com/watch?v=${id}`, `https://youtube.com/watch?v=${id}x`, 42].map(youtubeId), [null, null, null, null, null, null]);
});

test('chat: limpa o texto e entende os dados', () => {
  assert.equal(cleanText('  olá\n\tmundo  \u202e! '), 'olá mundo !');
  assert.equal(cleanText(42), '');
  assert.equal(cleanText('🐉'.repeat(5), 3), '🐉🐉🐉');
  assert.deepEqual(['d20', '2d6+3', '1d8 - 1', '21d6', 'd1', 'd101', 'abc', '2d'].map(parseDice), [
    { count: 1, sides: 20, bonus: 0 }, { count: 2, sides: 6, bonus: 3 }, { count: 1, sides: 8, bonus: -1 }, null, null, null, null, null,
  ]);
  assert.deepEqual(['/rolar', '/r 2d6', '/ROLAR d4+1', '/rolar banana', 'rolar d20', '/rolarx'].map(diceCommand), [
    { count: 1, sides: 20, bonus: 0 }, { count: 2, sides: 6, bonus: 0 }, { count: 1, sides: 4, bonus: 1 }, null, null, null,
  ]);
  const fixed = (...faces: number[]) => () => faces.shift()!;
  assert.equal(rollText(parseDice('2d6+3')!, roll(parseDice('2d6+3')!, fixed(4, 3))), 'rolou 2d6+3: 10 (4 + 3 + 3)');
  assert.equal(rollText(parseDice('1d8-1')!, roll(parseDice('1d8-1')!, fixed(5))), 'rolou 1d8-1: 4 (5 − 1)');
  assert.equal(rollText(parseDice('d20')!, roll(parseDice('d20')!, fixed(20))), 'rolou 1d20: 20 · 20 natural!');
  assert.equal(rollText(parseDice('d20')!, roll(parseDice('d20')!, fixed(7))), 'rolou 1d20: 7');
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

// The first cell holding `key` in a grid.
function cellOf(grid: string[], key: string): [number, number] {
  const y = grid.findIndex(row => row.includes(key));
  return [grid[y].indexOf(key), y];
}

test('bebeholder: reações variadas (carinho, mordida, filosofia), todas cabem numa linha do chat', () => {
  assert.ok(BEBEHOLDER_REACTIONS.some(r => r.happy) && BEBEHOLDER_REACTIONS.some(r => !r.happy));
  assert.ok(BEBEHOLDER_REACTIONS.some(r => /mord/i.test(r.text)) && BEBEHOLDER_REACTIONS.some(r => r.text.includes('"')));
  for (const r of BEBEHOLDER_REACTIONS) assert.ok(`fez carinho no Bebeholder: ${r.text}`.length <= CHAT_MAX, r.text);
  assert.equal(cuddleReaction(() => 0), BEBEHOLDER_REACTIONS[0]);
  assert.equal(cuddleReaction(() => .999999), BEBEHOLDER_REACTIONS.at(-1));
});
