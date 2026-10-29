import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MODERN_SHEETS,modernSheetFor} from '../shared/sprites.ts';
import {spriteDensity,spriteFeet} from '../shared/lab.ts';
import {compileMaps,step} from '../shared/movement.ts';
import {V2_MAPS} from '../shared/map.ts';
test('HD: 17 folhas completas, arquivos separados, pés e densidade independentes do porte',()=>{
 assert.equal(MODERN_SHEETS.length,17);
 for(const id of MODERN_SHEETS){
  const atlas=JSON.parse(readFileSync(new URL(`../../public/taverna/sprites/${id}.json`,import.meta.url),'utf8'));
  const png=readFileSync(new URL(`../../public/taverna/sprites/${id}.png`,import.meta.url));
  assert.equal(atlas.meta.density,2);assert.equal(spriteDensity(id),2);assert.equal(spriteFeet(id),244/256);
  assert.equal(png.readUInt32BE(16),atlas.meta.size.w);assert.equal(png.readUInt32BE(20),atlas.meta.size.h);
  assert.equal(atlas.frames['frente-parado'].frame.w,256);
  for(const side of ['frente','direita','esquerda'])for(let n=1;n<=11;n++)assert.ok(atlas.frames[`${side}-expressao-${n}`]);
 }
 assert.equal(spriteDensity('galdrim'),1);assert.equal(spriteFeet('galdrim'),92/96);
 for(const [name,id] of [['Ória','oria'],['Wal Killer','wal'],['Mirian','astatine'],['Edgar','edgar'],['Nuggets','nuggets']])assert.equal(modernSheetFor(name),`${id}-r12`);
});
test('portas: entrada pela linha interna, sem bolinhas, sem voltar ao andar para longe',()=>{
 const maps=compileMaps(V2_MAPS);
 // Hall south door is at y=30; y=29 now triggers, while moving up from its landing stays inside.
 assert.equal(step(maps.hall,{x:24,y:28},'down').map,'chegada');
 assert.equal(step(maps.hall,{x:24,y:28},'up').map,'hall');
 assert.equal(step(maps.cinema,{x:33,y:20},'right').map,'hall');
 assert.equal(step(maps.cinema,{x:34,y:20},'left').map,'cinema');
 // One cell of tolerance, never across a wall or multiple cells away.
 assert.equal(step(maps.hall,{x:24,y:26},'down').map,'hall');
 assert.equal(step(maps.hall,{x:0,y:0},'left').moved,false);
});
