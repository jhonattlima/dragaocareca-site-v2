import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, IS_R02 } from '../shared/map.ts';
import { boundary, facing, usable, InteractionIntent } from '../shared/interaction.ts';
import { compileMaps } from '../shared/movement.ts';

test('seleção: primeiro clique seleciona, segundo pede uso, ação apaga destaque e teclado cancela intenção',()=>{
  const input=new InteractionIntent();
  assert.equal(input.click('banco'),false);assert.equal(input.selected,'banco');assert.equal(input.queued,null);
  assert.equal(input.click('banco'),true);assert.equal(input.queued,'banco');
  input.used('banco');assert.equal(input.selected,null);assert.equal(input.queued,null);assert.equal(input.suppressed,'banco');
  input.click('portal');input.click('portal');input.cancel();assert.equal(input.queued,null);assert.equal(input.selected,null);
  assert.equal(input.click('portal'),false,'após cancelar, o próximo clique volta a selecionar');
});

test('seleção: frente de qualquer parte do banco, não só o ponto reservado do assento', {skip:!IS_R02},()=>{
  const o=MAPS.hall.furniture!.find(o=>o.id==='hall-bench-0')!;
  const at={x:o.x-o.w/2-.65,y:o.y-o.h*.55,dir:'right' as const};
  assert.ok(boundary(o,at).distance<2);
  assert.ok(facing(o,at));assert.equal(facing(o,{...at,dir:'left'}),false);
  assert.ok(usable(MAPS.hall,o));
  const top={x:o.x,y:o.y-o.h-.65,dir:'down' as const};
  assert.ok(facing(o,top));assert.equal(facing(o,{...top,dir:'up'}),false);
});

test('seleção: mesas comuns nunca são utilizáveis; três banquetas e sete portais têm PNG selecionável', {skip:!IS_R02},()=>{
  const tavern=MAPS.taverna;
  for(const o of tavern.furniture!.filter(o=>o.id.includes('-table-')))assert.equal(usable(tavern,o),false);
  const stools=tavern.furniture!.filter(o=>o.id.includes('-stool-'));assert.equal(stools.length,3);
  for(const o of stools){assert.ok(usable(tavern,o));assert.equal(tavern.seats!.filter(s=>s.objectId===o.id).length,1);}
  for(const map of Object.values(MAPS).filter(m=>m.teleport)){
    const portal=map.furniture!.find(o=>o.thingId===`teleporte-${map.id}`)!;
    assert.ok(portal && usable(map,portal));assert.equal(portal.solid,true);
    assert.ok(Math.abs(portal.w/portal.h-portal.bounds.w/portal.bounds.h)<1e-10,'portal sem compressão lateral');
  }
});

test('colisão: base opaca dos móveis bloqueia os pés, parte alta permite passar por trás; mesas mantêm profundidade', {skip:!IS_R02},()=>{
  const maps=compileMaps(MAPS);
  for(const map of Object.values(maps))for(const o of map.furniture??[]){
    if(o.solid===false)continue;
    // The sprite's upper rectangle is no longer a wall. The opaque bottom of the
    // object remains solid, including portals, while seating still requires interaction.
    for(let y=0;y<32;y++)for(let x=0;x<48;x++){
      const u=(x+.5-o.x+o.w/2)/o.w,v=(y+.7-o.y+o.h)/o.h;
      if(u<0||u>=1||v<.7||v>1)continue;
      const opaque=o.mask[Math.min(o.mask.length-1,Math.floor(v*o.mask.length))]?.[Math.floor(u*o.mask[0].length)]==='1';
      if(opaque)assert.equal(map.walkable(x,y),false,`${o.id}: pé dentro da base opaca`);
    }
    if(o.split!==undefined){assert.equal(o.split,.5);assert.ok(o.depth<o.y*32);assert.ok(o.depth>(o.y-o.h)*32);}
  }
  const hall=maps.hall,portal=hall.furniture!.find(o=>o.id==='hall-portal')!;
  const behind=[];let base=0;
  for(let y=0;y<32;y++)for(let x=0;x<48;x++){
    const u=(x+.5-portal.x+portal.w/2)/portal.w,v=(y+.7-portal.y+portal.h)/portal.h;
    if(u<0||u>=1||v<0||v>1)continue;
    if(v<.5&&hall.walkable(x,y))behind.push({x,y});
    if(v>=.7&&!hall.walkable(x,y))base++;
  }
  assert.ok(behind.length>0,'a parte alta do portal não bloqueia todo o retângulo');
  assert.ok(base>0,'o portal conserva uma base sólida');
  // Garden: two benches on the top line face down, two on the bottom line face up, towards the fountain.
  const garden=MAPS.jardim,benches=garden.furniture!.filter(o=>o.id.includes('-bench-'));
  assert.equal(benches.length,4);
  for(const b of benches){
    assert.ok(b.y<.8*32,'dentro do gramado');
    const seats=garden.seats!.filter(s=>s.objectId===b.id);assert.equal(seats.length,2);
    for(const s of seats)assert.equal(s.dir,b.y<16?'down':'up','voltado à fonte');
  }
});
