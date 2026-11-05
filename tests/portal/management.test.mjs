import sharp from 'sharp';
import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,mkdir}from'node:fs/promises';import {randomBytes}from'node:crypto';import{spawn,execFile}from'node:child_process';import{promisify}from'node:util';import{createServer}from'node:net';import PocketBase from'pocketbase';import{binaryPath,backendArgs}from'../../scripts/pocketbase.mjs';
test('gerenciadores: cronômetro, sigilo, descoberta concorrente, arquivo, prazo e XP reversível',{timeout:40000},async t=>{
 await mkdir(new URL('../../.local-taverna/',import.meta.url),{recursive:true});const dir=await mkdtemp(new URL('../../.local-taverna/pr13-',import.meta.url).pathname.replace(/^\/(.:)/,'$1'));const password=randomBytes(32).toString('hex'),secret=randomBytes(32).toString('hex');const probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));const url='http://127.0.0.1:'+port;
 await promisify(execFile)(binaryPath,['superuser','create','tests@example.test',password,'--dir',dir,...backendArgs],{env:{...process.env,DC_SUPPORT_IMPORT:'0'}});
 const logs=[],pb=spawn(binaryPath,['serve','--http=127.0.0.1:'+port,'--dir',dir,...backendArgs,'--hooksWatch=false'],{stdio:['ignore','pipe','pipe'],env:{...process.env,DC_SUPPORT_IMPORT:'0',TAVERNA_SECRET:secret}});pb.stdout.on('data',d=>logs.push(String(d)));pb.stderr.on('data',d=>logs.push(String(d)));t.after(()=>pb.kill());
 for(let i=0;i<100;i++){if(pb.exitCode!==null)throw Error(logs.join(''));try{if((await fetch(url+'/api/health')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const root=new PocketBase(url);root.autoCancellation(false);await root.collection('_superusers').authWithPassword('tests@example.test',password);await root.collections.update('dc_profiles',{passwordAuth:{enabled:true,identityFields:['email']}});
 const users=[];for(const [i,role]of['admin','teleouvinte','guilder'].entries()){const p=await root.collection('dc_profiles').create({email:`p${i}@example.test`,password,passwordConfirm:password,display_name:'Pessoa'+i,character_name:'Herói'+i,slug:'pessoa'+i,status:'active',role,verified:true});const c=new PocketBase(url);c.autoCancellation(false);await c.collection('dc_profiles').authWithPassword(p.email,password);users.push({p,c});}
 const[a,b,c]=users;const get=(u,v)=>u.c.send('/api/dc/management/'+v,{method:'GET'}),post=(u,v,body)=>u.c.send('/api/dc/management/'+v,{method:'POST',body});
 const state=await get(a,'admin'),place=state.catalog.places.find(p=>p.id==='cemiterio-sombrio').id,object=state.catalog.objects[0].id;
 await assert.rejects(get(b,'admin'));await assert.rejects(post(b,'save-scroll',{title:'Intruso'}));
 const scroll=await post(a,'save-scroll',{title:'História secreta',body:'SEGREDO-ANTES-DA-HORA',author:'Troah',wiki_place:place});
 const start=Date.now()+3600000;let event=await post(a,'save-event',{title:'Gincana',starts_at:new Date(start).toISOString(),ends_at:new Date(start+86400000).toISOString(),published:true,xp:5,first_bonus:10,items:[{scroll:scroll.id,object_id:object}]});
 const countdown=await get(b,'events');assert.equal(countdown[0].state,'countdown');assert.equal(countdown[0].found,0);assert.ok(!JSON.stringify(countdown).includes('SEGREDO'));assert.ok(!JSON.stringify(countdown).includes(object));
 const discover=async (u, target=object)=>{const r=await fetch(url+'/api/dc/scroll-discover',{method:'POST',headers:{'Content-Type':'application/json','X-Tavern-Key':secret},body:JSON.stringify({profile:u.p.id,object:target})});const d=await r.json();if(!r.ok)throw Error(JSON.stringify(d));return d;};
 assert.equal((await discover(b)).finds.length,0);assert.deepEqual(await root.send('/api/dc/released-scrolls',{method:'GET'}),[]);
 event={...event,starts_at:new Date(Date.now()-10000).toISOString(),items:[{scroll:scroll.id,object_id:object}]};await post(a,'save-event',event);
 const results=await Promise.all([discover(b),discover(c)]);assert.equal(results.flatMap(r=>r.finds).filter(f=>f.first).length,1);assert.equal(results.flatMap(r=>r.finds).reduce((n,f)=>n+f.xp,0),20);
 const earned=await root.collection('dc_profile_achievements').getFullList();
 assert.equal(earned.filter(r=>r.achievement_id==='scrollfind00001').length,2);
 assert.equal(earned.filter(r=>r.achievement_id==='scrollfirst0001').length,1);
 const winner=results[0].finds[0].first?b:c;
 assert.equal(earned.find(r=>r.achievement_id==='scrollfirst0001').profile_id,winner.p.id);
 assert.equal((await discover(b)).finds.length,1);
 assert.equal((await root.collection('dc_profile_achievements').getFullList()).length,3);assert.equal((await get(b,'events'))[0].found,1);
 const released=await root.send('/api/dc/released-scrolls',{method:'GET'});assert.equal(released[0].body,'SEGREDO-ANTES-DA-HORA');assert.equal(released[0].author,'Troah');
 await post(b,'save-find',{id:results[0].finds[0].id});assert.equal((await get(b,'archive'))[0].saved,true);await assert.rejects(post(c,'save-find',{id:results[0].finds[0].id}));
 await post(a,'save-event',{...event,ends_at:new Date(Date.now()-1).toISOString()});assert.equal((await get(b,'events')).length,0);assert.equal((await get(b,'archive')).length,1);
 await post(a,'save-event',{...event,ends_at:new Date(Date.now()+86400000).toISOString()});assert.equal((await get(b,'events'))[0].found,1);
 const quest=await post(a,'save-quest',{title:'Uma boa ação',description:'Conte sua ação',proof:'text',audience:'all',repeat:'daily',interval_hours:24,xp:7,published:true});await assert.rejects(post(b,'submit',{quest:quest.id}));
 const before=(await root.collection('dc_profiles').getOne(b.p.id)).xp;const submission=await post(b,'submit',{quest:quest.id,text:'Ajudei a Guilda'});await assert.rejects(post(b,'submit',{quest:quest.id,text:'De novo'}));assert.equal((await root.collection('dc_profiles').getOne(b.p.id)).xp,before+7);
 await assert.rejects(post(c,'revoke',{id:submission.id,reason:'Não sou admin'}));await post(a,'revoke',{id:submission.id,reason:'Comprovação incorreta'});await post(a,'revoke',{id:submission.id,reason:'Repetição'});assert.equal((await root.collection('dc_profiles').getOne(b.p.id)).xp,before);
 const photoQuest=await post(a,'save-quest',{title:'Com foto',description:'Teste de comprovação',proof:'photo',audience:'all',repeat:'interval',interval_hours:24,xp:3,published:true});
 const image=await sharp({create:{width:16,height:16,channels:3,background:'#806439'}}).webp().toBuffer();const form=new FormData();form.set('payload',JSON.stringify({quest:photoQuest.id,text:'Foto de teste'}));form.set('photo',new Blob([image],{type:'image/webp'}),'teste.webp');
 const photo=await post(b,'submit',form);assert.ok(photo.photo);const record=await b.c.collection('dc_manual_submissions').getOne(photo.id);assert.ok(record.photo);await assert.rejects(c.c.collection('dc_manual_submissions').getOne(photo.id));
 const token=await b.c.files.getToken();assert.equal((await fetch(b.c.files.getURL(record,record.photo,{token}))).ok,true);await assert.rejects(post(b,'submit',form));
 const guildQuest=await post(a,'save-quest',{title:'Só guilders',description:'Público restrito',proof:'none',audience:'guilder',repeat:'once',interval_hours:24,xp:0,published:true});await assert.rejects(post(b,'submit',{quest:guildQuest.id}));await post(c,'submit',{quest:guildQuest.id});
 assert.equal((await root.send('/api/dc/released-scrolls?path='+encodeURIComponent('/wiki/lugares/cemiterio-sombrio'),{method:'GET'})).length,1);assert.equal((await root.send('/api/dc/released-scrolls?path='+encodeURIComponent('/wiki/lugares/outro'),{method:'GET'})).length,0);
 const stats=await get(a,'stats');assert.equal(stats.find(r=>r.id===b.p.id).scrolls,1);assert.equal(stats.find(r=>r.id===b.p.id).revoked,1);

 const zores = state.scrolls.filter(record => /^zorespantano\d{3}$/.test(record.id));
 assert.equal(zores.length,10);
 assert.ok(zores.every(record => record.author === 'Zores' && state.catalog.places.some(p => p.id === record.wiki_place)));
 const getReleased = path => new PocketBase(url).send('/api/dc/released-scrolls?path='+encodeURIComponent(path),{method:'GET'});
 const swampPath = '/wiki/pantano-dos-sussurros';
 assert.equal((await getReleased(swampPath)).length,1,'acervo privado sem os textos de Zores');
 const trail = zores.filter(record => record.wiki_place === 'trilha-dos-sussurros');
 const hidingPlaces = state.catalog.objects.slice(1,3);
 assert.equal(trail.length,2);
 await post(a,'save-event',{
   title:'Teste de descobertas de Zores', starts_at:new Date(Date.now()-10000).toISOString(),
   ends_at:new Date(Date.now()+3600000).toISOString(), published:true, xp:0, first_bonus:0,
   items:trail.map((record,index) => ({scroll:record.id, object_id:hidingPlaces[index].id})),
 });
 for (const hidingPlace of hidingPlaces) assert.equal((await discover(b,hidingPlace.id)).finds.length,1);
 const trailStories = await getReleased('/wiki/lugares/trilha-dos-sussurros');
 assert.deepEqual(trailStories.map(row => row.series_order).sort((a,b) => a-b),[5,8]);
 assert.ok(trailStories.every(row => row.author==='Zores' && row.discoverer==='Herói1'));
 assert.equal((await getReleased(swampPath)).length,3,'região reúne o cemitério e os dois achados da trilha');
 assert.equal((await getReleased('/wiki/lugares/capela-muda')).length,0);
});
