import {fixtureTicket,fixtureConnectionMember} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {Client} from '@colyseus/sdk';
import {MAPS,FIRST_MAP} from '../shared/map.ts';
import {stepDuration,smoothMoveDuration} from '../shared/movement.ts';
import {createTavernServer} from '../src/server.ts';
import {signTicket} from '../shared/ticket.ts';

test('ritmo: exterior mais lento; interiores conservam o ritmo e jardim compensa a ampliação visual',()=>{
 assert.equal(stepDuration(MAPS.chegada),160);assert.equal(stepDuration(MAPS.chegada,true),100);
 for(const map of Object.values(MAPS).filter(m=>m.id!=='chegada')){
  const view=map.view??1;
  assert.equal(stepDuration(map)/view,100,map.id);assert.equal(stepDuration(map,true)/view,60,map.id);
  assert.equal(view,map.id==='jardim'&&process.env.TAVERNA_LAYOUT==='r02'?1.5:1,map.id);
 }
});

test('animação: deslocamentos acumulados são interpoláveis e não criam uma longa fila de atraso',()=>{
 for(const pace of [60,100,160]) {
  assert.equal(smoothMoveDuration(1,pace),pace);
  for(const cells of [.3,2,4,8]){
   const duration=smoothMoveDuration(cells,pace);assert.ok(duration>0 && duration<=pace*1.5);
   let previous=0;
   for(let time=0;time<=duration;time+=duration/12){const x=cells*32*Math.min(1,time/duration);assert.ok(x>=previous);assert.ok(x-previous<=cells*32/12+1e-8);previous=x;}
  }
 }
});

test('ritmo real: corrida regular no exterior é aceita sem correções, e rajada acima do limite é recusada', {timeout:10000},async t=>{
 const secret='ritmo-teste-local-com-mais-de-32-caracteres';process.env.TAVERNA_SECRET=secret;
 const tcp=createServer();await new Promise<void>(r=>tcp.listen(0,'127.0.0.1',r));const port=(tcp.address() as {port:number}).port;await new Promise<void>(r=>tcp.close(()=>r()));
 const server=createTavernServer();await server.listen(port,'127.0.0.1');let room:any;
 t.after(async()=>{if(room?.connection.isOpen)await room.leave();await server.gracefullyShutdown(false);});
 room=await new Client(`http://127.0.0.1:${port}`).joinOrCreate('taverna',{ticket:fixtureTicket({id:'ritmo',name:'Piloto',species:'Humano',className:'Mago',emblem:'trovador',level:1},secret)});room.onMessage('*',()=>{});
 const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 const until=async(fn:()=>boolean)=>{for(let i=0;i<100;i++){if(fn())return;await sleep(20);}assert.fail('tempo limite');};
 const me=()=>room.state.travelers?.get(room.sessionId);await until(()=>!!me());
 const start={x:me().x,y:me().y};let seq=0;
 for(let i=0;i<16;i++){
  const up=i%2===0;room.send('step',{dir:up?'up':'down',seq:++seq,run:true});
  await until(()=>me().seq===seq);
  assert.equal(me().map,FIRST_MAP);assert.equal(me().x,start.x);assert.equal(me().y,start.y-(up?1:0),'nenhum passo regular recusado');
  await sleep(stepDuration(MAPS.chegada,true));
 }
 for(let i=0;i<20;i++)room.send('step',{dir:'up',seq:++seq,run:true});
 await until(()=>me().seq===seq);assert.ok(start.y-me().y<=5,'limite exterior impede a rajada de20passos');
});
