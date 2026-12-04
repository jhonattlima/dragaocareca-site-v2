import {fixtureTicket,fixtureConnectionMember} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:net';
import {Client,type Room} from '@colyseus/sdk';
import {radioCatalog,tickRadio,emptyRadioCatalog,type RadioState} from '../shared/radio.ts';
import {signTicket} from '../shared/ticket.ts';
import {createTavernServer} from '../src/server.ts';
const songs=radioCatalog({bardo:[{id:'a',title:'A',src:'/taverna/radio/a.mp3',duration:10},{id:'b',title:'B',src:'/taverna/radio/b.mp3',duration:20}],originais:[],aleatorias:[{id:'c',title:'C',src:'https://example.test/c.mp3',duration:4},{id:'d',title:'D',src:'https://example.test/d.mp3',duration:4}]});
test('rádio: três estações, catálogo validado e nenhum arquivo fictício na estação vazia',()=>{
 assert.deepEqual(Object.keys(emptyRadioCatalog()),['bardo','originais','aleatorias']);
 assert.equal(radioCatalog({bardo:[{id:'x',title:'x',src:'javascript:alert(1)',duration:1},{id:'y',title:'y',src:'/taverna/radio/../../arquivo',duration:1}]}).bardo.length,0);
 const paused=tickRadio({station:'originais',index:0,offset:0,at:0,playing:true},songs,true,1000);assert.equal(paused.playing,false);
});
test('rádio: sala vazia congela posição, retoma sem pular o silêncio e avança faixas',()=>{
 let state:RadioState={station:'bardo',index:0,offset:0,at:1000,playing:true};
 state=tickRadio(state,songs,false,6000);assert.equal(state.offset,5);assert.equal(state.playing,false);
 state=tickRadio(state,songs,false,100000);assert.equal(state.offset,5);
 state=tickRadio(state,songs,true,200000);assert.equal(state.offset,5);assert.equal(state.playing,true);
 state=tickRadio(state,songs,true,206000);assert.equal(state.index,1);assert.equal(state.offset,1);
 let random:RadioState={station:'aleatorias',index:0,offset:0,at:0,playing:true};random=tickRadio(random,songs,true,5000,()=>0);assert.equal(random.index,1);assert.equal(random.offset,1);
});
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){for(let n=0;n<180;n++){if(fn())return;await sleep(20);}assert.fail('estado esperado não chegou');}
test('rádio real: estação compartilhada, acesso por proximidade e pausa com todos fora; invisível mantém identidade',{timeout:12000},async t=>{
 const base=new URL('../../.local-taverna/',import.meta.url);await mkdir(base,{recursive:true});
 const dir=await mkdtemp(new URL('radio-',base).pathname.replace(/^\/(.:)/,'$1'));process.env.TAVERNA_DATA=dir;process.env.TAVERNA_SECRET='radio-test-only-32-characters-secret';
 await writeFile(path.join(dir,'radio-catalog.json'),JSON.stringify(songs));
 await writeFile(path.join(dir,'v2-positions.json'),JSON.stringify({a:{map:'taverna',x:33,y:17,dir:'right'},b:{map:'hall',x:24,y:16,dir:'down'}}));
 const probe=createServer();await new Promise<void>(r=>probe.listen(0,'127.0.0.1',r));const port=(probe.address() as {port:number}).port;await new Promise<void>(r=>probe.close(()=>r()));
 const server=createTavernServer();await server.listen(port,'127.0.0.1');const rooms:Room[]=[];
 t.after(async()=>{for(const r of rooms)if(r.connection.isOpen)await r.leave();await server.gracefullyShutdown(false);await rm(dir,{recursive:true,force:true});});
 const join=async(id:string)=>{const room=await new Client(`http://127.0.0.1:${port}`).joinOrCreate('tavernav2',{ticket:fixtureTicket({id,name:id==='a'?'Opicutim':'Outro',species:'',className:'',emblem:'',level:0,characterId:id==='a'?'opicutim':'galdrim'},process.env.TAVERNA_SECRET!)});room.onMessage('*',()=>{});rooms.push(room);return room;};
 const a=await join('a'),b=await join('b');let first:RadioState|undefined,second:RadioState|undefined,error='';
 a.onMessage('radio-state',(s:RadioState)=>first=s);b.onMessage('radio-state',(s:RadioState)=>second=s);b.onMessage('radio-error',(e:{message:string})=>error=e.message);
 a.send('sync');b.send('sync');await until(()=>!!first?.playing&&!!second?.playing);
 assert.equal(a.state.travelers.get(a.sessionId).characterSheet,'opicutim-invisivel');
 b.send('radio',{station:'aleatorias'});await until(()=>!!error);assert.equal(first!.station,'bardo');
 a.send('radio',{station:'aleatorias'});await until(()=>first?.station==='aleatorias'&&second?.station==='aleatorias');
 a.send('visit',{sessionId:b.sessionId});await until(()=>a.state.travelers.get(a.sessionId).map==='hall');await until(()=>first?.playing===false&&second?.playing===false);
 const offset=first!.offset;await sleep(1150);assert.equal(first!.offset,offset,'ninguém na taverna: não avança');
});
