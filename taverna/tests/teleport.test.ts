import {fixtureTicket,fixtureConnectionMember} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { Client } from '@colyseus/sdk';
import { MAPS, IS_R02 } from '../shared/map.ts';
import { compileMaps, DIRS, step, stepDuration, findPath, type Dir } from '../shared/movement.ts';
import { teleportLanding, TELEPORT_MS } from '../shared/teleport.ts';
import { createTavernServer } from '../src/server.ts';
import { signTicket } from '../shared/ticket.ts';
const maps=compileMaps(MAPS);
test('portais: destino seguro e recusa de origem distante, desconhecido e ocupação', {skip:!IS_R02},()=>{
  const from={map:'hall',...maps.hall.teleport!};
  const landing=teleportLanding(maps,from,'cinema',[]);
  assert.ok(landing && maps.cinema.walkable(landing.x,landing.y));
  assert.equal(teleportLanding(maps,{map:'hall',x:0,y:0},'cinema',[]),null);
  for(const id of ['hall','inexistente','__proto__',42,null])assert.equal(teleportLanding(maps,from,id,[]),null);
  const pad=maps.cinema.teleport!;
  const occupied=[];for(let y=pad.y-4;y<=pad.y+4;y++)for(let x=pad.x-4;x<=pad.x+4;x++)occupied.push({map:'cinema',x,y});
  assert.equal(teleportLanding(maps,from,'cinema',occupied),null);
  for(const map of Object.values(maps).filter(m=>m.teleport)) {
    assert.ok(map.walkable(map.teleport!.x,map.teleport!.y));
    assert.ok(!map.portalAt(map.teleport!.x,map.teleport!.y));
    const source=map.id==='hall'?{map:'cinema',...maps.cinema.teleport!}:from;
    const arrived=teleportLanding(maps,source,map.id,[])!;assert.ok(arrived,`${map.id}: sem chegada segura`);
    const image=map.furniture!.find(o=>o.thingId===`teleporte-${map.id}`)!;
    assert.ok(arrived.x+.5<image.x-image.w/2-.35 || arrived.x+.5>image.x+image.w/2+.35 || arrived.y+.7<image.y-image.h-.35 || arrived.y+.7>image.y+.35,`${map.id}: chega fora do PNG do portal`);
  }
});
test('cinema: 14 assentos distintos, cada um alcançável por clique, e sem recortes retangulares', {skip:!IS_R02},()=>{
  assert.equal(maps.cinema.seats?.length,14);
  assert.equal(new Set(maps.cinema.seats!.map(s=>`${s.x},${s.y}`)).size,14);
  for(const s of maps.cinema.seats!)assert.equal(maps.cinema.seat(s.x,s.y),'up');
  for(const m of Object.values(maps))assert.equal(m.foreground?.length??0,0);
});
test('teleporte real: duas contas veem a viagem após luz; pedido remoto não move', {skip:!IS_R02,timeout:45000},async t=>{
  const secret='teleporte-teste-local-com-mais-de-32-caracteres';process.env.TAVERNA_SECRET=secret;
  const n=createServer();await new Promise<void>(r=>n.listen(0,'127.0.0.1',r));const port=(n.address() as {port:number}).port;await new Promise<void>(r=>n.close(()=>r()));
  const server=createTavernServer();await server.listen(port,'127.0.0.1');const rooms:any[]=[];
  t.after(async()=>{await Promise.all(rooms.map(r=>r.connection.isOpen?r.leave():Promise.resolve()));await server.gracefullyShutdown(false);});
  const join=async(id:string)=>{const r=await new Client(`http://127.0.0.1:${port}`).joinOrCreate('taverna',{ticket:fixtureTicket({id,name:id,species:'Humano',className:'Bardo',emblem:'trovador',level:1},secret)});r.onMessage('*',()=>{});rooms.push(r);return r;};
  const a=await join('piloto'),b=await join('observador');
  const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
  const until=async(fn:()=>boolean)=>{for(let i=0;i<100;i++){if(fn())return;await sleep(25);}assert.fail('tempo limite');};
  await until(()=>a.state.travelers?.size===2);const me=()=>a.state.travelers.get(a.sessionId);
  const results:any[]=[];a.onMessage('teleport-result',(e:any)=>results.push(e));const lights:any[]=[];b.onMessage('portal-light',(e:any)=>lights.push(e));
  a.send('teleport',{destination:'cinema'});await until(()=>results.length===1);assert.equal(results[0].ok,false);assert.equal(me().map,'chegada');
  const start={map:me().map,x:me().x,y:me().y},goal={map:'hall',...maps.hall.teleport!};
  const key=(p:any)=>`${p.map}:${p.x},${p.y}`;const queue=[start],came=new Map([[key(start),{prev:'',dir:'up' as Dir}]]);
  for(let i=0;i<queue.length&&!came.has(key(goal));i++)for(const dir of Object.keys(DIRS) as Dir[]){const next=step(maps[queue[i].map],queue[i],dir);if(next.moved&&!came.has(key(next))){came.set(key(next),{prev:key(queue[i]),dir});queue.push(next);}}
  assert.ok(came.has(key(goal)));const route:Dir[]=[];for(let at=key(goal);came.get(at)!.prev;at=came.get(at)!.prev)route.unshift(came.get(at)!.dir);
  // Wait for each authoritative acknowledgement. Fixed sleeps alone can batch steps on a
  // busy runner and leave the avatar short of the furniture while still acknowledging seq.
  let seq=0;
  const walk=async(path:Dir[])=>{for(const dir of path){
    const before={map:me().map,x:me().x,y:me().y,dir:me().dir};
    const expected=step(maps[before.map],before,dir);
    a.send('step',{dir,seq:++seq,run:true});await until(()=>me().seq===seq);
    assert.deepEqual({map:me().map,x:me().x,y:me().y},{map:expected.map,x:expected.x,y:expected.y},`passo ${seq} confirmado na posição prevista`);
    await sleep(stepDuration(maps[before.map],true)+10);
  }};
  await walk(route);
  assert.equal(me().map,'hall');a.send('teleport',{destination:'cinema'});await until(()=>lights.length>=1);assert.equal(me().map,'hall');
  await until(()=>results.length===2);assert.equal(results[1].ok,true);await until(()=>me().map==='cinema'&&b.state.travelers.get(a.sessionId)?.map==='cinema');
  const pad=maps.cinema.teleport!;assert.ok(Math.hypot(me().x-pad.x,me().y-pad.y)<=5);
  assert.ok(lights.some(e=>e.map==='hall'));await until(()=>lights.some(e=>e.map==='cinema'));
  assert.ok(Math.hypot(me().x-pad.x,me().y-pad.y)>=1.4,'chega ao lado, fora do centro');
  const seat=maps.cinema.seats![0];
  await walk(findPath(maps.cinema,me(),seat));
  await until(()=>me().seq===seq);assert.equal(me().seatId,'','andar até a cadeira não senta automaticamente');
  a.send('seat',{id:seat.id});await until(()=>me().seatId===seat.id);
  const seated={x:me().x,y:me().y};
  for(const dir of ['up','left','down','right']){a.send('step',{dir,seq:++seq});await until(()=>me().seq===seq);assert.equal(me().dir,seat.dir,'cadeira conserva a direção do móvel');assert.deepEqual({x:me().x,y:me().y},seated,'não gira nem anda na cadeira');}
  await until(()=>b.state.travelers.get(a.sessionId).seatId===seat.id);
  a.send('seat',{id:null});await until(()=>me().seatId==='');
  // Real server: a stool is the only kind that can turn while occupied.
  await walk(findPath(maps.cinema,me(),maps.cinema.teleport!));
  await until(()=>me().seq===seq);a.send('teleport',{destination:'taverna'});
  await until(()=>results.length===3);assert.equal(results[2].ok,true);await until(()=>me().map==='taverna');
  const stool=maps.taverna.seats.find(s=>s.rotatable)!;
  await walk(findPath(maps.taverna,me(),stool));
  await until(()=>me().seq===seq);a.send('seat',{id:stool.id});await until(()=>me().seatId===stool.id);
  const atStool={x:me().x,y:me().y};
  for(const dir of ['up','left','down','right']){a.send('step',{dir,seq:++seq});await until(()=>me().seq===seq);assert.equal(me().dir,dir,'banqueta pode girar');assert.deepEqual({x:me().x,y:me().y},atStool);}
  a.send('seat',{id:null});await until(()=>me().seatId==='');
});
