import test from 'node:test';
import assert from 'node:assert/strict';
import {boundary} from '../shared/interaction.ts';
import {MAPS,IS_R02} from '../shared/map.ts';
import {compileMaps,findPath,step,type Step} from '../shared/movement.ts';
const maps=compileMaps(MAPS);
test('móveis: assentos sólidos só podem ser ocupados por interação; há piso livre ao lado', {skip:!IS_R02},()=>{
  for(const map of Object.values(maps))for(const seat of map.seats.filter(s=>s.objectId)) {
    assert.equal(map.walkable(seat.x,seat.y),false,seat.id);
    const o=map.furniture!.find(o=>o.id===seat.objectId)!;
    const places=[];
    for(let y=0;y<32;y++)for(let x=0;x<48;x++)if(boundary(o,{x:x+.5,y:y+.7}).distance<=2&&map.walkable(x,y)&&!map.portalAt(x,y))places.push({x,y});
    assert.ok(places.length,`${seat.id}: sem acesso lateral`);
    const from=places[0],end=findPath(map,from,seat).reduce<Step>((p,dir)=>step(map,p,dir),{...from,map:map.id,dir:'up' as const,moved:false,portal:null});
    assert.notDeepEqual({x:end.x,y:end.y},{x:seat.x,y:seat.y},'clique caminha ao lado, não ao interior do PNG');
    assert.ok(boundary(o,{x:end.x+.5,y:end.y+.7}).distance<=2);
    assert.ok(seat.anchor.x>=o.x-o.w/2 && seat.anchor.x<=o.x+o.w/2);
    assert.ok(seat.anchor.y>=o.y-o.h && seat.anchor.y<=o.y,'quadril dentro da superfície do assento');
    assert.ok(seat.depth!>o.depth,'corpo acima da camada base da cadeira');
  }
});
test('móveis: contornos vêm do alfa, e não de caixas com fundo', {skip:!IS_R02},()=>{
  for(const map of Object.values(maps))for(const o of map.furniture??[]) {
    assert.ok(o.contours.length && o.contours[0].length>8);
    assert.ok(o.mask.some(r=>r.includes('0')) && o.mask.some(r=>r.includes('1')),o.id);
    assert.ok(Math.abs(o.w/o.h-o.bounds.w/o.bounds.h)<1e-10,'proporção preservada');
  }
});
test('jardim: objetos espelhados em torno da fonte; moitas não bloqueiam, troncos e estátuas sim', {skip:!IS_R02},()=>{
  const map=maps.jardim,art=map.painting!,center=art.x+art.w*.5;
  const objects=map.furniture!.filter(o=>o.id!=='jardim-portal');
  for(const o of objects)assert.ok(objects.some(p=>Math.abs(p.x-(2*center-o.x))<1e-9&&Math.abs(p.y-o.y)<1e-9),`${o.id}: sem par espelhado`);
  assert.equal(objects.filter(o=>o.id.includes('-tree-')).length,4);
  assert.equal(objects.filter(o=>o.id.includes('-statue-')).length,5);
  for(const o of objects){
    const x=Math.floor(o.x),y=Math.floor(o.y-.7); // the cell whose feet (y+.7) stand on the object's base
    if(o.id.includes('-shrub-'))assert.ok(map.walkable(x,y),`${o.id}: moita sem colisão`);
    if(o.id.includes('-tree-')||o.id.includes('-statue-'))assert.equal(map.walkable(x,y),false,`${o.id}: base sólida`);
  }
});


test('cadeira vista de costas: encosto chega à lombar, à frente do corpo sentado, sem encobrir a cabeça', {skip:!IS_R02},()=>{
  for(const map of Object.values(maps))for(const seat of map.seats.filter(s=>s.objectId)) {
    const chair=map.furniture!.find(o=>o.id===seat.objectId)!;
    if(!chair.src.endsWith('/cadeira-costas.png'))continue;
    const rail=(chair.y-chair.h+chair.h*chair.frontCut!)*32;
    const hip=seat.anchor.y*32;
    assert.ok(hip-rail>=20 && hip-rail<=35,`${seat.id}: topo do encosto deve chegar acima do quadril, na lombar`);
    assert.ok(chair.depth+.2>seat.depth!,'encosto de primeiro plano entre a câmera e as costas');
    assert.ok(rail>hip-65*map.scale!,'cabeça continua acima do encosto');
  }
});
