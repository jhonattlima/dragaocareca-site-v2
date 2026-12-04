import {fixtureTicket,fixtureConnectionMember} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {Client} from '@colyseus/sdk';
import {createTavernServer} from '../src/server.ts';
import {signTicket} from '../shared/ticket.ts';
test('Taverna V2 tem laboratório e sala separados sem derrubar a sessão da Taverna', {timeout:12000},async t=>{
 const secret='teste-r11-v2-apenas-fixture-32-caracteres';process.env.TAVERNA_SECRET=secret;
 const tcp=createServer();await new Promise<void>(r=>tcp.listen(0,'127.0.0.1',r));const port=(tcp.address() as {port:number}).port;await new Promise<void>(r=>tcp.close(()=>r()));const server=createTavernServer();await server.listen(port,'127.0.0.1');const rooms:any[]=[];
 t.after(async()=>{for(const r of rooms)if(r.connection.isOpen)await r.leave();await server.gracefullyShutdown(false);});
 const join=async(name:string)=>{const r=await new Client(`http://127.0.0.1:${port}`).joinOrCreate(name,{ticket:fixtureTicket({id:'mesmo-usuario',characterId:'galdrim',canPreview:true,name:'Galdrim',species:'Elfo',className:'Mago',emblem:'trovador',level:3},secret)});r.onMessage('*',()=>{});rooms.push(r);return r;};
 const old=await join('taverna'),v2=await join('tavernav2');
 const until=async(fn:()=>boolean)=>{for(let n=0;n<100;n++){if(fn())return;await new Promise(r=>setTimeout(r,20));}assert.fail('timeout');};
 await until(()=>v2.state.travelers?.size===1&&old.state.travelers?.size===1);assert.notEqual(old.roomId,v2.roomId);assert.ok(old.connection.isOpen);assert.equal(v2.state.travelers.get(v2.sessionId).characterSheet,'galdrim-r18');
 v2.send('preview-character',{sheet:'rodrigo-humano-r18'});await until(()=>v2.state.travelers.get(v2.sessionId).previewSheet==='rodrigo-humano-r18');assert.ok(old.connection.isOpen);assert.notEqual(old.state.travelers.get(old.sessionId).previewSheet,'rodrigo-humano-r18');
});
