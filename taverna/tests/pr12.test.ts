import test from 'node:test';
import assert from 'node:assert/strict';
import {latestNotes,noteDay,pinNote} from '../shared/notes.ts';
import {visitLanding} from '../shared/visit.ts';
import {compileMap} from '../shared/movement.ts';
import {CURIOSITIES,curiosityLine} from '../shared/curiosities.ts';
import {floatingShift} from '../../src/taverna/floating.ts';
import {presenceAuthorized,presenceCount,trackPresence} from '../src/presence.ts';
import type {Note} from '../shared/things.ts';

test('recados: troca no próximo dia de Brasília, não duplica autor, não expira nem permite burlar ao retirar',()=>{
 const at=Date.parse('2026-11-01T02:59:59Z'),make=(id:string,when=at):Note=>({id,memberId:id,name:id,emblem:'',text:'Olá! ',at:when});
 assert.equal(noteDay(at),'2026-10-31');assert.equal(noteDay(at+1000),'2026-11-01');
 const old=Array.from({length:55},(_,i)=>make('m'+i,at-86400000)),first=pinNote(old,undefined,make('m0'));
 assert.equal(first.ok,true);assert.equal(first.notes.length,55);assert.equal(first.notes.filter(n=>n.memberId==='m0').length,1);
 assert.equal(pinNote(first.notes,noteDay(at),make('m0',at+100)).ok,false);
 assert.equal(pinNote([],noteDay(at),make('m0',at+100)).ok,false,'retirar não reseta a cota');
 assert.equal(pinNote(first.notes,noteDay(at),make('m0',at+1000)).ok,true);
 const long=pinNote([],undefined,{...make('emoji'),text:'🐉'.repeat(240)});assert.equal([...long.notes[0].text].length,200);
 assert.equal(latestNotes([make('m0',at),make('m0',at-1)])[0].at,at,'recados antigos preservam somente o mais recente de cada autor');
});
test('visita: escolhe chão livre sem ocupar pessoa, cadeira, portal ou linha da porta',()=>{
 const map=compileMap({id:'teste',name:'Teste',grid:Array.from({length:12},()=>'.'.repeat(12)),portals:[{name:'Porta',from:[{x:5,y:3}],to:{map:'teste',x:9,y:9,dir:'down'}}],doorReach:2,teleport:{x:4,y:6},seats:[{id:'cadeira',x:5,y:6,dir:'up',anchor:{x:5,y:6},area:{x:5,y:6,w:1,h:1}}]});
 const target={x:6,y:6},occupied=[target,{x:6,y:7}];
 const to=visitLanding(map,target,occupied);assert.ok(to);assert.notDeepEqual([to.x,to.y],[5,6]);assert.notDeepEqual([to.x,to.y],[6,7]);assert.ok(Math.hypot(to.x-4,to.y-6)>=3);
 const all=Array.from({length:144},(_,i)=>({x:i%12,y:Math.floor(i/12)}));assert.equal(visitLanding(map,target,all),null);
});
test('balões: os quatro cantos ficam dentro da câmera em densidades e zooms variados',()=>{
 for(const zoom of [.35,.75,1,1.5,3]){
  const view={x:150,y:80,width:390/zoom,height:700/zoom};
  for(const x of [view.x-90,view.x+view.width-20])for(const y of [view.y-50,view.y+view.height-5]){
   const box={x,y,width:300/zoom,height:160/zoom},pad=12/zoom,shift=floatingShift(box,view,pad);
   assert.ok(box.x+shift.x>=view.x+pad-.001);assert.ok(box.y+shift.y>=view.y+pad-.001);
   assert.ok(box.x+shift.x+box.width<=view.x+view.width-pad+.001);assert.ok(box.y+shift.y+box.height<=view.y+view.height-pad+.001);
  }
 }
});
test('presença interna: exige segredo e conta membros únicos, removendo a sala ao encerrar',()=>{
 const key='x'.repeat(32);assert.ok(presenceAuthorized(key,key));for(const value of [undefined,'','x'.repeat(31),['x'.repeat(32)]])assert.equal(presenceAuthorized(value,key),false);
 const a=trackPresence('test-a',()=>[{memberId:'a'},{memberId:'b'}]),b=trackPresence('test-b',()=>[{memberId:'a'}]);
 try{assert.equal(presenceCount(),2);a();assert.equal(presenceCount(),1);}finally{a();b();}assert.equal(presenceCount(),0);
});
test('ambiente: cada objeto possui seis respostas diferentes e as extremidades do sorteio são válidas',()=>{
 for(const [map,items] of Object.entries(CURIOSITIES))for(const [id,secret]of Object.entries(items)){
  assert.equal(new Set(secret.lines).size,6,map+id);
  assert.equal(curiosityLine(`curiosidade-${map}-${id}`,()=>0),secret.lines[0]);assert.equal(curiosityLine(`curiosidade-${map}-${id}`,()=>.9999),secret.lines[5]);
 }
});

test('instrumentos: pontos diante do piano e ao redor do violão estão nas zonas corretas',()=>{
 const piano=CURIOSITIES.jogos.piano.area,guitar=CURIOSITIES.jogos.viola.area;
 const inside=(a:{x:number;y:number;w:number;h:number},x:number,y:number)=>x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h;
 assert.ok(inside(piano,15,12));assert.ok(inside(guitar,36,21));assert.equal(inside(guitar,36,12),false);
});

test('novos objetos: zonas acessíveis, uma árvore, duas placas e espelho na pia',async()=>{
 const {V2_MAPS}=await import('../shared/map.ts');const {nearbyCuriosity}=await import('../shared/curiosities.ts');
 assert.equal(V2_MAPS.jardim.things!.filter(t=>t.kind==='ambiente'&&t.name==='Árvore curiosa').length,1);
 assert.equal(V2_MAPS.jardim.things!.filter(t=>t.kind==='ambiente'&&t.name==='Placa — em breve').length,2);
 assert.equal(V2_MAPS.enfermaria.things!.filter(t=>t.kind==='ambiente'&&t.name==='Cama da enfermaria').length,2);
 assert.equal(nearbyCuriosity(V2_MAPS.banhos,24,12)?.name,'Espelho da pia');
 assert.equal(nearbyCuriosity(V2_MAPS.hall,24,16)?.name,'Tapete do hall');
 assert.equal(nearbyCuriosity(V2_MAPS.hall,16,11)?.name,'Bancada de recepção');
 for(const [id,map] of Object.entries(V2_MAPS))for(const t of map.things??[]){if(t.kind!=='ambiente')continue;
  const compiled=compileMap(map);let reachable=false;
  for(let y=0;y<32;y++)for(let x=0;x<48;x++)if(compiled.walkable(x,y)&&nearbyCuriosity(map,x,y)?.id===t.id)reachable=true;
  assert.ok(reachable,id+': '+t.name);
 }
});

// R13: investigate from reachable ground around the painted fountain and behind both curtains.
test('fonte central e cortinas: todas as aproximações indicadas ativam o objeto correto',async()=>{
 const {V2_MAPS}=await import('../shared/map.ts');const {nearbyCuriosity}=await import('../shared/curiosities.ts');
 for(const [map,id,points]of [['jardim','fonte',[[19,16],[29,16],[24,12],[24,20]]],['cinema','cortina-esquerda',[[14,7]]],['cinema','cortina-direita',[[34,7]]]] as const){
  const compiled=compileMap(V2_MAPS[map]);for(const [x,y]of points){assert.ok(compiled.walkable(x,y),map+': '+x+','+y);assert.equal(nearbyCuriosity(V2_MAPS[map],x,y)?.id,'curiosidade-'+map+'-'+id);}
 }
});
