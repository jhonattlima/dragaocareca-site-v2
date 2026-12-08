import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {COMPANIONS,LAB_CHARACTERS,labCharacterScale,spriteDensity,spriteFeet} from '../shared/lab.ts';
import {CHARACTER_IDS,characterSheet} from '../shared/characters.ts';
import {extraActionsFor} from '../shared/actions-r18.ts';
test('R18: porte visível respeita ALTURAS-ELENCO mesmo com margens diferentes nas ações',()=>{
 const small=new Set(['junna','misty','oria','zores','gus','rodoy','kavartu','kandrik']);
 for(const entry of LAB_CHARACTERS){
  if(entry.id==='opicutim-invisivel')continue;
  const id=entry.id.replace('-r18',''),atlas=JSON.parse(readFileSync(new URL(`../../public/taverna/sprites/${entry.id}.json`,import.meta.url),'utf8'));
  const desired=84*(small.has(id)?.9:['aleph','olziro'].includes(id)?1.5:1.2);
  assert.ok(Math.abs(atlas.meta.bodyHeight*labCharacterScale(entry.id)-desired)<.01,entry.id);
  assert.equal(spriteDensity(entry.id),2);assert.equal(spriteFeet(entry.id),340/384);
  for(const [key,frame] of Object.entries(atlas.frames) as [string,any][]){
   assert.deepEqual(frame.sourceSize,{w:512,h:384},key);assert.equal(frame.trimmed,true);
   assert.ok(frame.frame.x+frame.frame.w<=atlas.meta.size.w);assert.ok(frame.frame.y+frame.frame.h<=atlas.meta.size.h);
   assert.ok(frame.spriteSourceSize.x+frame.spriteSourceSize.w<=512);assert.ok(frame.spriteSourceSize.y+frame.spriteSourceSize.h<=384);
  }
 }
 assert.equal(characterSheet('molina'),'rodrigo-humano-r18');assert.equal(characterSheet('vico'),'provisorio');assert.equal(CHARACTER_IDS.length,39);
});
test('R18: ações especiais só aparecem com suas folhas; olhos do ARE e poses sem substituição de identidade',()=>{
 for(const entry of LAB_CHARACTERS){
  if(entry.id==='opicutim-invisivel')continue;
  const atlas=JSON.parse(readFileSync(new URL(`../../public/taverna/sprites/${entry.id}.json`,import.meta.url),'utf8'));
  for(const action of extraActionsFor(entry.id)){
   const groups=action==='especial'?['conjurar','tocar-musica','manipular-bonecos','transformar']:[action];
   assert.ok(groups.some(group=>['frente','direita','costas'].some(side=>atlas.frames[`${side}-${group}-1`])),entry.id+action);
  }
 }
 const are=JSON.parse(readFileSync(new URL('../../public/taverna/sprites/are-r18.json',import.meta.url),'utf8'));
 for(const side of ['frente','direita','esquerda'])assert.ok(are.frames[`${side}-olho-2`]);
});
test('R18: Mollie e o cão do Pramex seguem os donos, Mollie normalizada pela menor pose existente e cão do Pramex inalterado',()=>{
 assert.deepEqual(COMPANIONS,{'anya-r18':'anya-yorkshire-r18','pramex-r18':'pramex-cao-r18'});
 for(const [owner,pet] of Object.entries(COMPANIONS)){
  assert.ok(!LAB_CHARACTERS.some(c=>c.id===pet),pet+' não é personagem escolhível');
  const atlas=JSON.parse(readFileSync(new URL(`../../public/taverna/sprites/${pet}.json`,import.meta.url),'utf8'));
  for(const side of ['frente','direita','esquerda','costas']){
   assert.ok(atlas.frames[`${side}-parado`],pet+side);
   for(const [group,poses] of [['parado',2],['andar',4],['sentar',2],['deitar',2]] as const)for(let i=1;i<=poses;i++)assert.ok(atlas.frames[`${side}-${group}-${i}`],`${pet} ${side}-${group}-${i}`);
  }
  const ownerHeight=84*labCharacterScale(owner),height=atlas.meta.bodyHeight*labCharacterScale(pet);
  assert.ok(Math.abs(height/ownerHeight-(pet.startsWith('anya')?3/7:1/2))<.01,pet);
 }
});

test('Mollie: caminhada não aumenta o corpo, todos os pés usam a mesma linha e os aliases continuam válidos',()=>{
 const a=JSON.parse(readFileSync(new URL('../../public/taverna/sprites/anya-yorkshire-r18.json',import.meta.url),'utf8'));
 for(const side of ['frente','direita','esquerda','costas']){
  const idle=a.frames[side+'-parado-1'];
  for(const group of ['parado','andar','sentar','deitar'])for(let i=1;i<=(group==='andar'?4:2);i++){
   const f=a.frames[side+'-'+group+'-'+i],s=f.spriteSourceSize;assert.ok(Math.abs(s.y+s.h-340)<=1,side+group+i+' pés');
   if(group==='andar'){assert.ok(f.frame.h<134);assert.ok(Math.abs(f.frame.h/idle.frame.h-1)<.09,side+' caminhada');}
   assert.deepEqual(f.sourceSize,{w:512,h:384});
  }
  assert.deepEqual(a.frames[side+'-parado'],idle);
 }
});
