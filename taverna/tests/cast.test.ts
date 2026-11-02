import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LAB_CHARACTERS,isLabCharacter,labCharacterScale} from '../shared/lab.ts';
import {MAPS,IS_R02} from '../shared/map.ts';

test('elenco pronto: 33 personagens com atlas R18, sem Vico e sem membros excluídos',()=>{
 assert.equal(LAB_CHARACTERS.length,34);
 for(const id of ['vico','vico-r09','jheni','lusa','aurin','baldur','adalbonero','guilherme-m'])assert.equal(isLabCharacter(id),false,id);
 assert.equal(new Set(LAB_CHARACTERS.map(c=>c.id)).size,LAB_CHARACTERS.length);
 for(const character of LAB_CHARACTERS){
  if(character.id==='opicutim-invisivel'){assert.ok(isLabCharacter(character.id));continue;}
  const atlas=JSON.parse(readFileSync(new URL(`../../public/taverna/sprites/${character.id}.json`,import.meta.url),'utf8'));
  const png=readFileSync(new URL(`../../public/taverna/sprites/${character.id}.png`,import.meta.url));
  assert.equal(png.readUInt32BE(16),atlas.meta.size.w);assert.equal(png.readUInt32BE(20),atlas.meta.size.h);
  if(character.id.endsWith('-r18'))for(const side of ['frente','costas','direita','esquerda']){
   for(let i=1;i<=4;i++)assert.ok(atlas.frames[`${side}-andar-${i}`]);
   for(let i=1;i<=3;i++)assert.ok(atlas.frames[`${side}-acenar-${i}`]);
   assert.ok(atlas.frames[`${side}-sentar-2`]);
  }
 }
});
test('escala: humanos e portes similares +20%; baixos 25% menores conforme ALTURAS-ELENCO',()=>{
 for(const id of ['galdrim','bron','darini','nuggets','edgar','wal','astatine','tiamat','are'])assert.equal(labCharacterScale(id+'-r12'),1.2);
 for(const id of ['oria','misty','junna','zores'])assert.equal(labCharacterScale(id+'-r12'),.9);
 assert.equal(labCharacterScale('gus-r12'),.9);
 assert.equal(labCharacterScale('bron-r12','Fada'),1.2,'a troca de visual usa o porte da arte, sem herdar a raça da conta');
 for(const race of ['Halfling','Hafling','Fada','Goblin','Gnomo'])assert.equal(labCharacterScale('provisorio',race),.9);
});
test('assentos: só as três banquetas giram; cadeiras, sofás e bancos têm direção fixa', {skip:!IS_R02},()=>{
 const seats=Object.values(MAPS).flatMap(m=>m.seats??[]);
 const rotatable=seats.filter(s=>s.rotatable);assert.equal(rotatable.length,3);
 for(const s of rotatable)assert.ok(s.objectId?.includes('-stool-'));
 for(const s of seats.filter(s=>!s.objectId?.includes('-stool-')))assert.notEqual(s.rotatable,true);
});
