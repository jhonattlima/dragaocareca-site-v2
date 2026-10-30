import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { LEGACY_MAPS, MAPS, IS_R02 } from '../shared/map.ts';
import { R02_MAPS } from '../shared/layouts/r02.ts';
import { compileMaps } from '../shared/movement.ts';

test('R02: seleção local explícita e exterior original preservado', () => {
  assert.strictEqual(MAPS.chegada.grid, LEGACY_MAPS.chegada.grid, 'pintura e geometria externas preservadas');
  assert.equal(Object.keys(LEGACY_MAPS).length, 20, 'nenhuma definição anterior excluída');
  assert.equal(Object.keys(MAPS).length, IS_R02 ? 8 : 20);
  assert.equal(LEGACY_MAPS.chegada.painting, undefined);
  const bytes = readFileSync(new URL('../../public/taverna/mapas/chegada.webp', import.meta.url));
  assert.ok(bytes.length > 10000);
});

test('R02: sete cômodos e ligações correspondem à planta, sem usar escada em breve', () => {
  const expected: Record<string, string[]> = {
    hall:['chegada','cinema','cozinha','jardim'], cinema:['hall'], cozinha:['hall','taverna'],
    taverna:['cozinha','jogos'], jogos:['jardim','taverna'], banhos:['jardim'], jardim:['banhos','hall','jogos'],
  };
  assert.equal(Object.keys(R02_MAPS).length, 7);
  for (const [id, targets] of Object.entries(expected)) {
    assert.deepEqual(R02_MAPS[id].portals.map(p => p.to.map).sort(), targets.sort(), id);
  }
});

test('R02: PNGs originais íntegros, sem deformação da proporção ou troca de versão', () => {
  
  for (const map of Object.values(R02_MAPS)) {
    const art = map.painting!; const manifest = JSON.parse(readFileSync(new URL('../../public'+art.src.replace(/[^/]+$/,'origem.json'),import.meta.url),'utf8'));
    const bytes = readFileSync(new URL(`../../public${art.src}`, import.meta.url));
    const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
    const item = manifest.items.find((i: {slug:string}) => art.src.endsWith(i.slug + '.png'));
    assert.ok(item, map.id);
    assert.deepEqual([width,height], item.size, map.id);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), item.sha256, map.id);
    assert.ok(Math.abs(art.w/art.h - width/height) < 1e-10, `${map.id}: pintura deformada`);
  }
});

test('R02: quatro atividades conservam IDs, e áreas livres não atravessam móveis', () => {
  const maps = compileMaps(R02_MAPS);
  const before = Object.values(LEGACY_MAPS).flatMap(m => m.things ?? []).map(t => [t.id,t.kind]).sort();
  const after = Object.values(R02_MAPS).flatMap(m => m.things ?? []).filter(t => t.kind !== 'teleporte' && t.kind !== 'estatua').map(t => [t.id,t.kind]).sort();
  assert.deepEqual(after, before);
  // New in R02: the garden's five statues, each with its plaque.
  const statues = R02_MAPS.jardim.things!.filter(t => t.kind === 'estatua');
  assert.deepEqual(statues.map(t => t.id).sort(), ['estatua-aldabonero','estatua-aurin','estatua-baldur','estatua-kavartu','estatua-lusa']);
  for (const t of statues) assert.ok(t.text && R02_MAPS.jardim.furniture!.some(o => o.thingId === t.id), t.id);
  for (const [id,x,y] of [['hall',16,7],['hall',32,5],['cozinha',24,17],['jogos',24,18],['jardim',24,16]] as const) {
    assert.equal(maps[id].walkable(x,y), false, `${id}: móvel em ${x},${y}`);
  }
  for (const [id,x,y] of [['hall',16,10],['cinema',23,6],['jogos',20,17],['jogos',31,7]] as const) {
    assert.ok(maps[id].walkable(x,y) && maps[id].thingAt(x,y), `${id}: atividade alcançável em ${x},${y}`);
  }
});
