// Existing isolated fixtures do not import the real member roster.
process.env.DC_SUPPORT_IMPORT='0';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,cp,mkdir,readdir,readFile} from 'node:fs/promises';
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createServer} from 'node:net';
import {randomBytes} from 'node:crypto';
import path from 'node:path';
import PocketBase from 'pocketbase';
import {binaryPath,backendArgs,projectRoot} from '../../scripts/pocketbase.mjs';
const execute=promisify(execFile),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/N+8AAAAASUVORK5CYII=','base64');
const client=url=>{const p=new PocketBase(url);p.autoCancellation(false);return p;};
async function free(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
async function ready(url,proc){for(let n=0;n<100;n++){if(proc.exitCode!==null)throw Error('PB failed');try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('timeout');}
test('Guilda R11: migração de notas, fotos privadas, XP diário e lembretes', {timeout:45000},async t=>{
 await mkdir(path.join(projectRoot,'.local-taverna'),{recursive:true});
 const dir=await mkdtemp(path.join(projectRoot,'.local-taverna','r11-test-')),data=path.join(dir,'data'),old=path.join(dir,'old');await mkdir(old);
 // Start from the real previous schema, place an old vote, then run the new migrations.
 const migrations=path.join(projectRoot,'pocketbase','pb_migrations');for(const name of await readdir(migrations))if(name<'1791331214')await cp(path.join(migrations,name),path.join(old,name));
 const password=randomBytes(32).toString('hex'),secret=randomBytes(32).toString('hex'),port=await free(),url=`http://127.0.0.1:${port}`;let proc;
 const args=['--hooksDir',path.join(projectRoot,'pocketbase','pb_hooks'),'--migrationsDir',old,'--automigrate=false'];
 await execute(binaryPath,['superuser','create','r11@example.test',password,'--dir',data,...args]);
 const start=async(migrationArgs)=>{proc=spawn(binaryPath,['serve',`--http=127.0.0.1:${port}`,'--dir',data,...migrationArgs,'--hooksWatch=false'],{stdio:['ignore','pipe','pipe'],env:{...process.env,PUSH_DISPATCH_SECRET:secret}});let log='';proc.stdout.on('data',x=>log+=x);proc.stderr.on('data',x=>log+=x);try{await ready(url+'/api/health',proc);}catch(err){throw Error(log);} };
 const stop=async()=>{if(proc&&proc.exitCode===null){const done=new Promise(r=>proc.once('exit',r));proc.kill();await done;}};
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});
 await start(args);const root=client(url);await root.collection('_superusers').authWithPassword('r11@example.test',password);await root.collections.update('dc_profiles',{passwordAuth:{enabled:true,identityFields:['email']}});
 const users=[];for(let i=0;i<3;i++){const row=await root.collection('dc_profiles').create({email:`r11-${i}@example.test`,password,passwordConfirm:password,display_name:`Personagem ${i}`,slug:`personagem-r11-${i}`,role:i===2?'pending':'guilder',status:'active',verified:true});const pb=client(url);await pb.collection('dc_profiles').authWithPassword(row.email,password);users.push(pb);}
 const [a,b,pending]=users,film=await root.collection('dc_films').create({title:'Filme da migração',year:2001,slug:'filme-migracao',opens_at:'2020-01-01 15:00:00.000Z',status:'published'});
 const review=await root.collection('dc_film_reviews').create({film_id:film.id,profile_id:a.authStore.record.id,rating:3.5});
 await stop();await start(backendArgs);
 await t.test('nota antiga dobra uma única vez e novas notas aceitam 9,5 e 10',async()=>{
  assert.equal((await root.collection('dc_film_reviews').getOne(review.id)).rating,7);
  assert.equal((await root.collection('dc_film_reviews').getOne(review.id)).rating_original_five,3.5);
  await assert.rejects(a.collection('dc_film_reviews').update(review.id,{rating_original_five:1}));
  await a.collection('dc_film_reviews').update(review.id,{rating:9.5});await assert.rejects(a.collection('dc_film_reviews').update(review.id,{rating:10.5}));
  await stop();await start(backendArgs);assert.equal((await root.collection('dc_film_reviews').getOne(review.id)).rating,9.5);
 });
 const send=(pb,shared=false)=>{const form=new FormData();form.set('photo',new File([png],'fruta.png',{type:'image/png'}));form.set('shared',String(shared));return pb.send('/api/dc/fruit',{method:'POST',body:form});};
 await t.test('foto obrigatória e conta aprovada; não aceita XP por endpoint genérico',async()=>{
  await assert.rejects(a.send('/api/dc/fruit',{method:'POST',body:{}}));await assert.rejects(send(pending));await assert.rejects(a.send('/api/dc/quests/fruta',{method:'POST',body:{}}));
 });
 let photo;
 await t.test('dois envios simultâneos rendem apenas 5 XP; foto privada protegida',async()=>{
  const attempts=await Promise.allSettled([send(a),send(a)]);assert.ok(attempts.some(r=>r.status==='fulfilled'));
  const rows=await root.collection('dc_fruit_photos').getFullList({filter:`profile_id="${a.authStore.record.id}"`});assert.equal(rows.length,1);photo=rows[0];
  const profile=await root.collection('dc_profiles').getOne(a.authStore.record.id);assert.equal(profile.xp,15);
  assert.equal((await b.collection('dc_fruit_photos').getFullList()).length,0);await assert.rejects(b.collection('dc_fruit_photos').getOne(photo.id));
  assert.equal((await fetch(root.files.getURL(photo,photo.photo))).status,404);
  const token=await a.files.getToken();assert.equal((await fetch(a.files.getURL(photo,photo.photo,{token}))).status,200);
  assert.equal((await send(a)).already,true);assert.equal((await root.collection('dc_profiles').getOne(a.authStore.record.id)).xp,15);
 });
 await t.test('carinho no bebeholder: 1 XP só no primeiro do dia, mesmo em pedidos simultâneos',async()=>{
  const cuddle=pb=>pb.send('/api/dc/taverna/bebeholder',{method:'POST'});
  await assert.rejects(cuddle(pending));
  const paid=(await Promise.allSettled([cuddle(a),cuddle(a),cuddle(a)])).filter(r=>r.status==='fulfilled'&&r.value.xp===1);assert.equal(paid.length,1);
  assert.equal((await cuddle(a)).xp,0);assert.equal((await root.collection('dc_profiles').getOne(a.authStore.record.id)).xp,16);
 });
 await t.test('compartilhar é opcional e não publica fotos privadas de outras pessoas',async()=>{
  await send(b,true);const visible=await a.collection('dc_fruit_photos').getFullList({filter:'shared = true'});assert.equal(visible.length,1);assert.equal(visible[0].profile_id,b.authStore.record.id);
  assert.equal((await client(url).collection('dc_fruit_photos').getFullList()).length,0);
 });
 await t.test('feitos e apoio ignoram qualquer período e incluem crédito anterior',async()=>{
  await root.collection('dc_profiles').update(a.authStore.record.id,{support_months_prior:12});
  const apoio=await a.send('/api/dc/rankings?key=apoio&mode=custom&start=2099-01-01&end=2099-01-01',{method:'GET'});assert.equal(apoio.period.mode,'all');assert.equal(apoio.scores[a.authStore.record.id],12);
  assert.equal((await a.send('/api/dc/rankings?key=feitos&mode=custom&start=invalid',{method:'GET'})).period.mode,'all');
 });
 await t.test('lembretes privados, sem duplicação, preferência e isolamento dos dispositivos',async()=>{
  const first=await a.send('/api/dc/reminders',{method:'GET'}),again=await a.send('/api/dc/reminders',{method:'GET'});assert.deepEqual(first,again);assert.ok(first.notifications.length<=2);
  assert.ok(Array.isArray((await pending.send('/api/dc/reminders',{method:'GET'})).notifications));await assert.rejects(a.send('/api/dc/reminders/dispatch',{method:'POST',body:{}}));
  await a.send('/api/dc/reminders',{method:'POST',body:{enabled:false}});assert.equal((await a.send('/api/dc/reminders',{method:'GET'})).enabled,false);
  await assert.rejects(a.send('/api/dc/reminders',{method:'POST',body:{subscription:{endpoint:'https://127.0.0.1/secrets',keys:{auth:'x'.repeat(22),p256dh:'y'.repeat(87)}}}}));
  const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/test-r11',keys:{auth:'x'.repeat(22),p256dh:'y'.repeat(87)}};
  await a.send('/api/dc/reminders',{method:'POST',body:{subscription}});await b.send('/api/dc/reminders',{method:'POST',body:{subscription}});
  const dispatch=await fetch(url+'/api/dc/reminders/dispatch',{method:'POST',headers:{'Content-Type':'application/json','X-Guild-Dispatch':secret},body:'{}'});assert.equal(dispatch.status,200);assert.ok(Array.isArray((await dispatch.json()).jobs));
  const subs=await root.collection('dc_push_subscriptions').getFullList();assert.equal(subs.length,1);assert.equal(subs[0].profile_id,b.authStore.record.id);
  await assert.rejects(a.collection('dc_push_subscriptions').getFullList());
 });
});
