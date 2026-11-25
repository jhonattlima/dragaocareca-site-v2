import {fixtureTicket,fixtureConnectionMember} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn,type ChildProcess} from 'node:child_process';
import {createServer} from 'node:net';
import {Client,type Room} from '@colyseus/sdk';
import {signTicket,readTicket} from '../shared/ticket.ts';
import {characterSheet} from '../shared/characters.ts';
import {restorePlace} from '../src/positions.ts';
import {compileMaps,DIRS,step,type Dir} from '../shared/movement.ts';
import {V2_MAPS} from '../shared/map.ts';
const maps=compileMaps(V2_MAPS),secret='identidade-r13-teste-nao-usar-em-producao';
const delay=(n:number)=>new Promise(r=>setTimeout(r,n));
async function until(check:()=>boolean){for(let n=0;n<150;n++){if(check())return;await delay(20);}assert.fail('timeout');}
async function freePort(){const s=createServer();await new Promise<void>(r=>s.listen(0,'127.0.0.1',r));const p=(s.address() as {port:number}).port;await new Promise<void>(r=>s.close(()=>r()));return p;}
test('vínculo assinado é independente de nome, rejeita id inexistente e não concede teste por strings',()=>{
 const base={id:'u',name:'Bron',species:'Humano',className:'Bardo',emblem:'',level:1};
 assert.equal(characterSheet(readTicket(signTicket({...base,characterId:'oria'},secret),secret)?.characterId),'oria-r18');
 assert.equal(characterSheet('vico'),'provisorio');
 assert.equal(readTicket(signTicket({...base,canPreview:'true' as unknown as boolean},secret),secret)?.canPreview,undefined);
 const token=signTicket({...base,canPreview:false},secret),[body,mac]=token.split('.');
 const forged=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(body,'base64url').toString()),canPreview:true})).toString('base64url');
 assert.equal(readTicket(`${forged}.${mac}`,secret),null);
});
test('retorno valida piso, direção, cadeira ocupada e mapa removido',()=>{
 assert.equal(restorePlace({map:'sumiu',x:0,y:0,dir:'up'},maps,[]),null);
 const map=Object.values(maps).find(m=>m.seats.some(s=>s.objectId))!,seat=map.seats.find(s=>s.objectId)!;
 const p={map:map.id,x:seat.x,y:seat.y,dir:'left',seatId:seat.id};
 const restored=restorePlace(p,maps,[])!;assert.equal(restored.seatId,seat.id);assert.equal(restored.dir,seat.rotatable?'left':seat.dir);
 const moved=restorePlace(p,maps,[restored])!;assert.ok(moved);assert.notDeepEqual([moved.x,moved.y],[seat.x,seat.y]);assert.ok(map.walkable(moved.x,moved.y));assert.ok(!map.portalAt(moved.x,moved.y));assert.ok(!moved.seatId);
 assert.equal(restorePlace({...p,x:NaN},maps,[]),null);
});
test('contas distintas retomam posição após saída e reinício real do processo; só Mestre troca o visual',{timeout:25000},async t=>{
 const dir=await mkdtemp(path.join(tmpdir(),'taverna-r13-')),port=await freePort();let child:ChildProcess|null=null;const rooms:Room[]=[];let logs='';
 async function stop(){if(!child||child.exitCode!==null)return;const p=child;await new Promise<void>(resolve=>{p.once('exit',()=>resolve());p.kill();});child=null;}
 t.after(async()=>{for(const r of rooms)if(r.connection.isOpen)await r.leave();await stop();await rm(dir,{recursive:true,force:true});});
 async function start(){child=spawn(process.execPath,['src/main.ts'],{cwd:new URL('..',import.meta.url),env:{...process.env,PORT:String(port),HOST:'127.0.0.1',TAVERNA_SECRET:secret,TAVERNA_DATA:dir},stdio:['ignore','pipe','pipe'],windowsHide:true});child.stdout?.on('data',d=>logs+=d);child.stderr?.on('data',d=>logs+=d);
   for(let n=0;n<100;n++){try{if((await fetch(`http://127.0.0.1:${port}/saude`)).ok)return;}catch{}if(child.exitCode!==null)assert.fail(logs);await delay(50);}assert.fail(logs);}
 const join=async(id:string,name:string,characterId:string,canPreview=false,world='tavernav2')=>{const r=await new Client(`http://127.0.0.1:${port}`).joinOrCreate(world,{ticket:fixtureTicket({id,name,characterId,canPreview,species:'Humano',className:'Bardo',emblem:'',level:1},secret),canPreview:true,characterId:'bron'});r.onMessage('*',()=>{});rooms.push(r);await until(()=>!!r.state.travelers?.get(r.sessionId));return r;};
 const me=(r:Room)=>r.state.travelers.get(r.sessionId),at=(r:Room)=>{const {map,x,y,dir}=me(r);return {map,x,y,dir};};
 await start();const a=await join('owner','Nome alterado','galdrim',true),b=await join('guilder','Galdrim','oria');
 assert.equal(me(a).characterSheet,'galdrim-r18');assert.equal(me(b).characterSheet,'oria-r18');
 b.send('preview-character',{sheet:'bron-r18'});await delay(150);assert.equal(me(b).previewSheet,'');
 a.send('preview-character',{sheet:'bron-r18'});await until(()=>me(a).previewSheet==='bron-r18');assert.equal(me(a).characterSheet,'galdrim-r18');
 const initialB=at(b),before=at(a),moveDir=(Object.keys(DIRS) as Dir[]).find(d=>{const p=step(maps[before.map],before,d);return p.moved&&!p.portal;})!;
 a.send('step',{dir:moveDir,seq:1});await until(()=>me(a).seq===1);const savedA=at(a);assert.notDeepEqual(savedA,before);assert.deepEqual(at(b),initialB);
 await a.leave();const reload=await join('owner','Outro nome','galdrim',true);assert.deepEqual(at(reload),savedA);assert.equal(me(reload).previewSheet,'');
 await reload.leave();await b.leave();await delay(100);
 const disk=JSON.parse(await readFile(path.join(dir,'v2-positions.json'),'utf8'));assert.deepEqual(disk.owner,savedA);assert.deepEqual(disk.guilder,initialB);
 await stop();await start();const after=await join('owner','Mesmo usuário','galdrim',true),phone=await join('guilder','Ória','oria');assert.deepEqual(at(after),savedA);assert.deepEqual(at(phone),initialB);
 const legacy=await join('owner','Nome','galdrim',true,'taverna');assert.notEqual(legacy.roomId,after.roomId);assert.ok(after.connection.isOpen);
});
