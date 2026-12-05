import {fixtureTicket} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createServer} from 'node:net';
import {spawn,type ChildProcess} from 'node:child_process';
import {once} from 'node:events';
import {Client} from '@colyseus/sdk';
import {createTavernServer,shutdownTavernServer} from '../src/server.ts';
import {save,flushAll} from '../src/store.ts';
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check:()=>boolean){for(let i=0;i<100;i++){if(check())return;await delay(20);}assert.fail('timeout');}
async function freePort(){const s=createServer();await new Promise<void>(resolve=>s.listen(0,'127.0.0.1',resolve));const port=(s.address() as {port:number}).port;await new Promise<void>(resolve=>s.close(()=>resolve()));return port;}

test('Taverna candidata: release, drenagem de WebSocket e posição persistida em dados efêmeros',async()=>{
 const old={...process.env},dir=await mkdtemp(path.join(tmpdir(),'tavern-release-'));
 process.env.TAVERNA_SECRET='fixture-secret-never-used-in-production-2026';process.env.TAVERNA_DATA=dir;
 process.env.RELEASE_SHA='b'.repeat(40);process.env.DEPLOYMENT_SLOT='green';process.env.TAVERNA_DRAIN_MS='1000';
 const server=createTavernServer(),port=await freePort(),url='http://127.0.0.1:'+port;
 let shut=false;
 try{
  await server.listen(port,'127.0.0.1');
  const ready=await fetch(url+'/saude');assert.equal(ready.status,200);
  const health=await ready.json() as {release:{commit:string;role:string}};assert.equal(health.release.commit,'b'.repeat(40));assert.equal(health.release.role,'guild-tavern');
  const room=await new Client(url).joinOrCreate('tavernav2',{ticket:fixtureTicket({id:'release-fixture',name:'Fixture',species:'Humano',className:'Bardo',emblem:'',level:1,characterId:'galdrim'},process.env.TAVERNA_SECRET)});
  let notified=false,closed=false;room.onMessage('*',()=>{});room.onMessage('server-restarting',()=>{notified=true;});room.onLeave(()=>{closed=true;});
  await until(()=>Boolean(room.state?.travelers?.get(room.sessionId)));
  const traveler=room.state.travelers.get(room.sessionId),expected={map:traveler.map,x:traveler.x,y:traveler.y,dir:traveler.dir};
  const shutting=shutdownTavernServer(server);
  const draining=await fetch(url+'/saude');assert.equal(draining.status,503);assert.equal((await draining.json() as {draining:boolean}).draining,true);
  await shutting;shut=true;assert.equal(notified,true);await until(()=>closed);
  const persisted=JSON.parse(await readFile(path.join(dir,'v2-positions.json'),'utf8'));
  assert.deepEqual(persisted['release-fixture'],expected);
  assert.deepEqual(Object.keys(persisted),['release-fixture']);
 }finally{
  if(!shut)await shutdownTavernServer(server);
  for(const key of Object.keys(process.env))if(!(key in old))delete process.env[key];Object.assign(process.env,old);
  await rm(dir,{recursive:true,force:true});
 }
});

test('falha ao gravar estado não é declarada como encerramento limpo',async()=>{
 const old=process.env.TAVERNA_DATA,dir=await mkdtemp(path.join(tmpdir(),'tavern-flush-'));
 process.env.TAVERNA_DATA=dir;
 try{
  save('fixture',()=>{throw Error('fixture write failure');});assert.throws(()=>flushAll(),/dados ainda não gravados/);
  save('fixture',()=>({recovered:true}));flushAll();assert.deepEqual(JSON.parse(await readFile(path.join(dir,'fixture.json'),'utf8')),{recovered:true});
 }finally{if(old===undefined)delete process.env.TAVERNA_DATA;else process.env.TAVERNA_DATA=old;await rm(dir,{recursive:true,force:true});}
});

test('SIGTERM real encerra a Taverna sem perder a posição (runtime Linux)',{skip:process.platform==='win32'?'Windows não entrega SIGTERM como sinal POSIX':false,timeout:20000},async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'tavern-signal-')),port=await freePort(),url='http://127.0.0.1:'+port;
 let child:ChildProcess|undefined,logs='';
 try{
  const secret='signal-fixture-secret-only-for-isolated-test';
  child=spawn(process.execPath,['src/main.ts'],{cwd:new URL('..',import.meta.url),env:{...process.env,HOST:'127.0.0.1',PORT:String(port),TAVERNA_DATA:dir,TAVERNA_SECRET:secret,TAVERNA_DRAIN_MS:'100'},stdio:['ignore','pipe','pipe'],windowsHide:true});
  child.stdout?.on('data',chunk=>logs+=chunk);child.stderr?.on('data',chunk=>logs+=chunk);
  let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url+'/saude')).ok){ready=true;break;}}catch{}if(child.exitCode!==null)break;await delay(50);}assert.ok(ready,logs);
  const room=await new Client(url).joinOrCreate('tavernav2',{ticket:fixtureTicket({id:'signal-fixture',name:'Fixture',species:'Humano',className:'Bardo',emblem:'',level:1,characterId:'galdrim'},secret)});
  room.onMessage('*',()=>{});await until(()=>Boolean(room.state?.travelers?.get(room.sessionId)));
  const traveler=room.state.travelers.get(room.sessionId),expected={map:traveler.map,x:traveler.x,y:traveler.y,dir:traveler.dir};
  const exited=once(child,'exit');child.kill('SIGTERM');const [code]=await exited;assert.equal(code,0,logs);
  const persisted=JSON.parse(await readFile(path.join(dir,'v2-positions.json'),'utf8'));assert.deepEqual(persisted['signal-fixture'],expected);
 }finally{if(child&&child.exitCode===null){const exited=once(child,'exit');child.kill('SIGKILL');await exited;}await rm(dir,{recursive:true,force:true});}
});
