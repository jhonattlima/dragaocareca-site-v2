// Existing isolated fixtures do not import the real member roster.
process.env.DC_SUPPORT_IMPORT='0';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,cp,readdir,rm} from 'node:fs/promises';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
import path from 'node:path';
import PocketBase,{BaseAuthStore} from 'pocketbase';
import {binaryPath,backendArgs,projectRoot} from '../../scripts/pocketbase.mjs';
import blood from '../../pocketbase/pb_hooks/lib/blood.js';
const {nextBloodDay}=blood,execute=promisify(execFile),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/N+8AAAAASUVORK5CYII=','base64');
const client=url=>{const p=new PocketBase(url,new BaseAuthStore());p.autoCancellation(false);return p;};
async function free(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const port=s.address().port;await new Promise(r=>s.close(r));return port;}
test('três meses de calendário tratam virada do ano, mês curto e ano bissexto',()=>{
 assert.equal(nextBloodDay('2026-10-29'),'2027-01-29');assert.equal(nextBloodDay('2026-11-30'),'2027-02-28');assert.equal(nextBloodDay('2023-11-30'),'2024-02-29');assert.equal(nextBloodDay('2026-01-31'),'2026-04-30');
});
test('R14: migração retroativa idempotente, recompensas por filme e doação privada',{timeout:45000},async t=>{
 const dir=await mkdtemp(path.join(projectRoot,'.local-taverna','r14-test-')),data=path.join(dir,'data'),old=path.join(dir,'old');await mkdir(old);
 const migrations=path.join(projectRoot,'pocketbase/pb_migrations');for(const name of await readdir(migrations))if(name<'1791331219')await cp(path.join(migrations,name),path.join(old,name));
 const args=['--hooksDir',path.join(projectRoot,'pocketbase/pb_hooks'),'--migrationsDir',old,'--automigrate=false'];
 const password=randomBytes(32).toString('hex'),port=await free(),url=`http://127.0.0.1:${port}`;let proc,output='';
 await execute(binaryPath,['superuser','create','r14@example.test',password,'--dir',data,...args]);
 async function stop(){if(proc&&proc.exitCode===null){const done=new Promise(r=>proc.once('exit',r));proc.kill();await done;}}
 async function start(migrationArgs){proc=spawn(binaryPath,['serve',`--http=127.0.0.1:${port}`,'--dir',data,...migrationArgs,'--hooksWatch=false'],{stdio:['ignore','pipe','pipe'],env:{...process.env,TAVERNA_MASTER_ID:''}});proc.stdout.on('data',d=>output+=d);proc.stderr.on('data',d=>output+=d);for(let i=0;i<100;i++){if(proc.exitCode!==null)throw Error(output);try{if((await fetch(url+'/api/health')).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error(output);}
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
 await start(args);const root=client(url);await root.collection('_superusers').authWithPassword('r14@example.test',password);await root.collections.update('dc_profiles',{passwordAuth:{enabled:true,identityFields:['email']}});
 const users=[];for(let i=0;i<3;i++){const row=await root.collection('dc_profiles').create({email:`r14-${i}@example.test`,password,passwordConfirm:password,display_name:`R14 ${i}`,slug:`r14-${i}`,role:i===2?'pending':'guilder',status:'active',verified:true,xp:i===0?42:0});const p=client(url);await p.collection('dc_profiles').authWithPassword(row.email,password);users.push(p);}
 const [a,b,pending]=users,aid=a.authStore.record.id,bid=b.authStore.record.id;
 await root.collection('dc_profiles').update(aid,{xp:42}); // Account creation intentionally starts at zero; seed an existing balance afterwards.
 const film=await root.collection('dc_films').create({title:'Filme antigo',slug:'filme-antigo-r14',year:2000});
 const other=await root.collection('dc_films').create({title:'Outro filme',slug:'outro-r14',year:2001});
 const first=await root.collection('dc_film_reviews').create({film_id:film.id,profile_id:aid,rating:0});
 await root.collection('dc_film_reviews').create({film_id:other.id,profile_id:aid,rating:9.5});
 await stop();await start(backendArgs);
 await t.test('retroativo reconhece inclusive nota zero sem apagar o saldo anterior',async()=>{
  assert.equal((await root.collection('dc_profiles').getOne(aid)).xp,62);
  const logs=await root.collection('dc_quest_log').getFullList({filter:`profile_id="${aid}"`});assert.equal(logs.length,2);assert.ok(logs.every(l=>l.xp===10&&l.film_reward));
  assert.equal((await root.collection('dc_film_reviews').getOne(first.id)).rating,0);
  await stop();await start(backendArgs);assert.equal((await root.collection('dc_profiles').getOne(aid)).xp,62);
 });
 await t.test('edição, recriação e requisições concorrentes nunca duplicam XP por conta/filme',async()=>{
  await a.collection('dc_film_reviews').update(first.id,{rating:8.5});assert.equal((await root.collection('dc_profiles').getOne(aid)).xp,62);
  await root.collection('dc_film_reviews').delete(first.id);await a.collection('dc_film_reviews').create({film_id:film.id,profile_id:aid,rating:7});assert.equal((await root.collection('dc_profiles').getOne(aid)).xp,62);
  const requests=await Promise.allSettled([b.collection('dc_film_reviews').create({film_id:film.id,profile_id:bid,rating:5}),b.collection('dc_film_reviews').create({film_id:film.id,profile_id:bid,rating:6})]);assert.ok(requests.some(r=>r.status==='fulfilled'));
  assert.equal((await root.collection('dc_profiles').getOne(bid)).xp,10);
  assert.equal((await root.collection('dc_quest_log').getFullList({filter:`profile_id="${bid}" && quest="filmao@${film.id}"`})).length,1);
  const row=await b.collection('dc_film_reviews').getFirstListItem(`profile_id="${bid}"`);await assert.rejects(b.collection('dc_film_reviews').update(row.id,{film_id:other.id}));
  await assert.rejects(b.send('/api/dc/quests/filmao',{method:'POST',body:{}}));
 });
 const send=(p,shared=false)=>{const form=new FormData();form.set('photo',new File([png],'foto.png',{type:'image/png'}));form.set('shared',String(shared));form.set('day','2000-01-01');form.set('xp','9999');form.set('profile_id',bid);return p.send('/api/dc/blood',{method:'POST',body:form});};
 let photo;
 await t.test('foto obrigatória, conta aprovada e nada de crédito via endpoint genérico',async()=>{
  await assert.rejects(a.send('/api/dc/blood',{method:'POST',body:{}}));await assert.rejects(send(pending));await assert.rejects(a.send('/api/dc/quests/sangue',{method:'POST',body:{}}));
  await assert.rejects(a.collection('dc_blood_photos').create({profile_id:aid,day:'2026-01-01',next_day:'2026-01-01',photo:new File([png],'fake.png',{type:'image/png'})}));
 });
 await t.test('dois envios simultâneos pagam75XP uma vez, usam data do servidor e protegem a foto',async()=>{
  const attempts=await Promise.allSettled([send(a),send(a)]);assert.ok(attempts.some(r=>r.status==='fulfilled'));
  const rows=await root.collection('dc_blood_photos').getFullList({filter:`profile_id="${aid}"`});assert.equal(rows.length,1);photo=rows[0];
  const today=new Date(Date.now()-3*3600000).toISOString().slice(0,10);assert.equal(photo.day,today);assert.equal(photo.next_day,nextBloodDay(today));assert.equal(photo.shared,false);
  assert.equal((await root.collection('dc_profiles').getOne(aid)).xp,137);await assert.rejects(send(a));
  assert.equal((await b.collection('dc_blood_photos').getFullList()).length,0);await assert.rejects(b.collection('dc_blood_photos').getOne(photo.id));
  assert.equal((await fetch(root.files.getURL(photo,photo.photo))).status,404);const token=await a.files.getToken();assert.equal((await fetch(a.files.getURL(photo,photo.photo,{token}))).status,200);
 });
 await t.test('libera no dia do vencimento, mantém os outros membros independentes e permite compartilhar',async()=>{
  const today=new Date(Date.now()-3*3600000).toISOString().slice(0,10),form=new FormData();form.set('profile_id',bid);form.set('day','2020-01-01');form.set('next_day',today);form.set('photo',new File([png],'antiga.png',{type:'image/png'}));await root.collection('dc_blood_photos').create(form);
  await send(b,true);assert.equal((await root.collection('dc_profiles').getOne(bid)).xp,85);
  const shared=await a.collection('dc_blood_photos').getFullList({filter:'shared = true'});assert.equal(shared.length,1);assert.equal(shared[0].profile_id,bid);
  assert.equal((await client(url).collection('dc_blood_photos').getFullList()).length,0);
  assert.equal((await root.collection('dc_blood_photos').getFullList({filter:`profile_id="${aid}"`})).length,1);
 });
});
