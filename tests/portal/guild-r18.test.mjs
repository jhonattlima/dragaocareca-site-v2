// Existing isolated fixtures do not import the real member roster.
process.env.DC_SUPPORT_IMPORT='0';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
import path from 'node:path';
import PocketBase,{BaseAuthStore} from 'pocketbase';
import {binaryPath,backendArgs,projectRoot} from '../../scripts/pocketbase.mjs';
import birthdays from '../../pocketbase/pb_hooks/lib/birthdays.js';
import {RANKINGS,rankMembers} from '../../src/guild/rankings.ts';
const execute=promisify(execFile),client=url=>{const p=new PocketBase(url,new BaseAuthStore());p.autoCancellation(false);return p;};
async function free(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
test('aniversários: 08h Brasília, calendário válido e notificação diária idempotente',()=>{
 assert.equal(birthdays.clock(Date.parse('2026-10-29T10:59:00Z')).hour,7);
 assert.equal(birthdays.clock(Date.parse('2026-10-29T11:00:00Z')).hour,8);
 assert.equal(birthdays.clock(Date.parse('2026-10-29T01:00:00Z')).day,'2026-10-28');
 for(const v of ['02-29','10-29','12-31'])assert.ok(birthdays.valid(v));
 for(const v of ['02-30','04-31','13-01','01-00','2000-01-01'])assert.equal(birthdays.valid(v),false);
 const person={id:'birthday-person',getString:k=>({status:'active',birthday_md:'10-29',character_name:'Ória',display_name:'Nome privado'}[k]??'')};
 const viewer={id:'pending-person',getString:k=>k==='status'?'active':''},rows=[];
 const app={findRecordsByFilter:(name,_f,_s,_n,_o,args)=>name==='dc_profiles'?[person]:rows.filter(r=>r.profile_id===args.p&&r.slot===args.s),findCollectionByNameOrId:()=>({}),save:r=>rows.push(r)};
 const previous=globalThis.Record;globalThis.Record=class{set(k,v){this[k]=v;}};
 try{birthdays.generate(app,viewer,Date.parse('2026-10-29T10:59Z'));assert.equal(rows.length,0);birthdays.generate(app,viewer,Date.parse('2026-10-29T11:00Z'));birthdays.generate(app,viewer,Date.parse('2026-10-29T23:00Z'));assert.equal(rows.length,1);assert.equal(rows[0].slot,'2026-10-29@08');assert.equal(rows[0].path,'/aniversarios');assert.match(rows[0].body,/Ória/);assert.doesNotMatch(rows[0].body,/Nome privado/);}
 finally{globalThis.Record=previous;}
});
test('XP exclui bancada; posição pessoal real fora do top5; ranking completo não duplica a pessoa',()=>{
 const board=RANKINGS.find(r=>r.key==='xp'),data={feats:new Map()},people=Array.from({length:11},(_,i)=>({id:String(i),character_name:`Pessoa ${i}`,display_name:'Pessoa',xp:110-i*10,is_host:i===0,role:'guilder',status:'active'}));
 const rank=rankMembers(board,people,data,'10');assert.equal(rank.top.length,5);assert.equal(rank.top[0].member.id,'1');assert.equal(rank.me.position,10);assert.ok(rank.top.every(r=>!r.member.is_host));
 assert.equal(rankMembers(board,people,data,'2').me,null);const full=rankMembers(board,people,data,'10',Number.MAX_SAFE_INTEGER);assert.equal(full.top.length,10);assert.equal(full.me,null);
});
test('R18: autorização dos aniversários, mensagens persistentes e notificações sem expor dados',{timeout:45000},async t=>{
 const dir=await mkdtemp(path.join(projectRoot,'.local-taverna','r18-test-')),password=randomBytes(32).toString('hex'),port=await free(),url=`http://127.0.0.1:${port}`;let output='';
 await execute(binaryPath,['superuser','create','r18@example.test',password,'--dir',dir,...backendArgs]);
 const proc=spawn(binaryPath,['serve',`--http=127.0.0.1:${port}`,'--dir',dir,...backendArgs,'--hooksWatch=false'],{stdio:['ignore','pipe','pipe']});proc.stdout.on('data',d=>output+=d);proc.stderr.on('data',d=>output+=d);
 t.after(async()=>{if(proc.exitCode===null){const done=new Promise(r=>proc.once('exit',r));proc.kill();await done;}await rm(dir,{recursive:true,force:true});});
 for(let i=0;i<100;i++){if(proc.exitCode!==null)throw Error(output);try{if((await fetch(url+'/api/health')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const root=client(url);await root.collection('_superusers').authWithPassword('r18@example.test',password);await root.collections.update('dc_profiles',{passwordAuth:{enabled:true,identityFields:['email']}});
 const users=[];for(let i=0;i<5;i++){const row=await root.collection('dc_profiles').create({email:`r18-${i}@example.test`,password,passwordConfirm:password,display_name:`R18 ${i}`,slug:`r18-${i}`,role:i===3?'pending':'guilder',status:'active',verified:true,is_host:i===2});const p=client(url);await p.collection('dc_profiles').authWithPassword(row.email,password);users.push(p);if(i===4)await root.collection('dc_profiles').update(row.id,{status:'blocked'});}
 const [a,b,host,pending,blocked]=users,aid=a.authStore.record.id,bid=b.authStore.record.id,today=birthdays.clock().md;
 const send=(p,path,body)=>p.send('/api/dc/birthdays'+path,{method:'POST',body});
 await t.test('somente data própria por endpoint; datas inválidas e atualização direta são recusadas',async()=>{
  await assert.rejects(send(a,'/date',{md:'02-30'}));await assert.rejects(a.collection('dc_profiles').update(aid,{birthday_md:today}));await assert.rejects(send(blocked,'/date',{md:today}));
  await send(b,'/date',{md:today,profile_id:aid});assert.equal((await root.collection('dc_profiles').getOne(bid)).birthday_md,today);assert.equal((await root.collection('dc_profiles').getOne(aid)).birthday_md,'');
  const list=await a.send('/api/dc/birthdays',{method:'GET'});assert.ok(list.today.some(p=>p.id===bid));assert.ok(list.people.every(p=>!('email' in p)&&!('contact_email' in p)));
  await assert.rejects(pending.send('/api/dc/birthdays',{method:'GET'}));
 });
 let wish;
 await t.test('parabéns persiste, atualiza uma vez por ano, ignora autor forjado e limita 600 caracteres',async()=>{
  await send(a,'/wish',{recipient:bid,body:'Parabéns <script>alert(1)</script>',author:host.authStore.record.id,year:1900});
  let rows=await a.collection('dc_birthday_wishes').getFullList();assert.equal(rows.length,1);wish=rows[0];assert.equal(wish.author,aid);assert.equal(wish.year,birthdays.clock().year);
  await send(a,'/wish',{recipient:bid,body:'Feliz aniversário!'});rows=await b.collection('dc_birthday_wishes').getFullList();assert.equal(rows.length,1);assert.equal(rows[0].id,wish.id);assert.equal(rows[0].body,'Feliz aniversário!');
  await assert.rejects(send(a,'/wish',{recipient:bid,body:'a'.repeat(601)}));await assert.rejects(send(b,'/wish',{recipient:bid,body:'Meu próprio recado'}));await assert.rejects(send(pending,'/wish',{recipient:bid,body:'Pendente'}));
  await assert.rejects(host.collection('dc_birthday_wishes').update(wish.id,{body:'Alteração indevida'}));await assert.rejects(send(host,'/wish',{remove:wish.id}));
 });
 await t.test('privacidade oculta aniversário e mural; mensagens antigas ficam após a data; destinatário remove',async()=>{
  await send(b,'/date',{md:today,hidden:true});assert.ok(!(await a.send('/api/dc/birthdays',{method:'GET'})).people.some(p=>p.id===bid));assert.equal((await a.collection('dc_birthday_wishes').getFullList()).length,0);await assert.rejects(send(a,'/wish',{recipient:bid,body:'Oculto'}));
  await send(b,'/date',{md:today==='01-01'?'01-02':'01-01',hidden:false});assert.equal((await a.collection('dc_birthday_wishes').getFullList()).length,1);await assert.rejects(send(a,'/wish',{recipient:bid,body:'Fora do dia'}));
  await send(b,'/wish',{remove:wish.id});assert.equal((await a.collection('dc_birthday_wishes').getFullList()).length,0);
 });
 await t.test('novos personagens são atribuíveis sem incluir quem saiu; XP omite bancada no backend',async()=>{
  for(const [p,id] of [[a,'aleph'],[b,'fpmilk'],[host,'filha-jaci']])await root.collection('dc_profiles').update(p.authStore.record.id,{tavern_character:id});
  await assert.rejects(root.collection('dc_profiles').update(aid,{tavern_character:'vico'}));
  await root.collection('dc_profiles').update(aid,{xp:100});await root.collection('dc_profiles').update(host.authStore.record.id,{xp:999});
  const scores=(await a.send('/api/dc/rankings?key=apoio',{method:'GET'})).scores;assert.ok(!(host.authStore.record.id in scores));
  const xp=(await a.send('/api/dc/rankings?key=xp&mode=all',{method:'GET'})).scores;assert.ok(!(host.authStore.record.id in xp));
 });
});
