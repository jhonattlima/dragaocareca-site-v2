import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readdir,cp,rm} from 'node:fs/promises';import path from 'node:path';
import {spawn,execFile} from 'node:child_process';import {promisify} from 'node:util';import {randomBytes} from 'node:crypto';import {createServer} from 'node:net';import PocketBase from 'pocketbase';
import {binaryPath,backendArgs,projectRoot} from '../../scripts/pocketbase.mjs';
test('feitos de pergaminhos: migração retroativa preserva arte manual, XP e concessões sem duplicar',{timeout:45000},async t=>{
 await mkdir(path.join(projectRoot,'.local-taverna'),{recursive:true});
 const directory=await mkdtemp(path.join(projectRoot,'.local-taverna','feats-upgrade-')),old=path.join(directory,'migrations'),data=path.join(directory,'data');await mkdir(old);
 for(const name of await readdir(path.join(projectRoot,'pocketbase/pb_migrations')))if(name<'1791331236')await cp(path.join(projectRoot,'pocketbase/pb_migrations',name),path.join(old,name));
 const args=['--hooksDir',path.join(projectRoot,'pocketbase/pb_hooks'),'--migrationsDir',old,'--automigrate=false'];
 const env={...process.env,DC_SUPPORT_IMPORT:'0'},password=randomBytes(32).toString('hex'),probe=createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));const url='http://127.0.0.1:'+port;
 let proc,output='';const execute=promisify(execFile);
 async function stop(){if(proc&&proc.exitCode===null){const stopped=new Promise(r=>proc.once('exit',r));proc.kill();await stopped;}}
 async function start(options){proc=spawn(binaryPath,['serve','--http=127.0.0.1:'+port,'--dir',data,...options,'--hooksWatch=false'],{env,stdio:['ignore','pipe','pipe']});proc.stdout.on('data',d=>output+=d);proc.stderr.on('data',d=>output+=d);for(let i=0;i<150;i++){if(proc.exitCode!==null)throw Error(output);try{if((await fetch(url+'/api/health')).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error(output);}
 t.after(async()=>{await stop();await rm(directory,{recursive:true,force:true});});
 await execute(binaryPath,['superuser','create','upgrade@example.test',password,'--dir',data,...args],{env});await start(args);
 const root=new PocketBase(url);root.autoCancellation(false);await root.collection('_superusers').authWithPassword('upgrade@example.test',password);
 const people=[];for(let i=0;i<2;i++)people.push(await root.collection('dc_profiles').create({email:'found'+i+'@example.test',password,passwordConfirm:password,display_name:'Pessoa '+i,slug:'found-'+i,role:'guilder',status:'active',xp:11+i}));
 for(let i=0;i<2;i++){await root.collection('dc_profiles').update(people[i].id,{xp:11+i});assert.equal((await root.collection('dc_profiles').getOne(people[i].id)).xp,11+i);}
 const scroll=await root.collection('dc_scroll_bank').create({title:'História antiga',body:'Texto',author:'Autor',wiki_place:'podquest'});
 const event=await root.collection('dc_events').create({title:'Evento encerrado',starts_at:'2026-10-01 00:00:00Z',ends_at:'2026-10-02 00:00:00Z',published:true});
 const item=await root.collection('dc_event_scrolls').create({event:event.id,scroll:scroll.id,object_id:'curiosidade-taverna-lareira',first_profile:people[0].id});
 for(let i=0;i<2;i++)await root.collection('dc_scroll_finds').create({item:item.id,profile_id:people[i].id,first:i===0,saved:false,snapshot:{title:'História antiga'},xp:5});
 const custom=await root.collection('dc_achievements').create({name:'Arte antiga',description:'Preservar',rarity:'Épico',active:true,image_url:'https://example.test/arte-antiga.png'});
 await root.collection('dc_profile_achievements').create({profile_id:people[0].id,achievement_id:custom.id,awarded_at:'2026-10-01'});
 await stop();await start(backendArgs);
 const awards=await root.collection('dc_profile_achievements').getFullList();assert.equal(awards.length,4);assert.equal(awards.filter(a=>a.achievement_id==='scrollfind00001').length,2);assert.equal(awards.find(a=>a.achievement_id==='scrollfirst0001').profile_id,people[0].id);
 assert.equal((await root.collection('dc_achievements').getOne(custom.id)).image_url,'https://example.test/arte-antiga.png');
 for(let i=0;i<2;i++)assert.equal((await root.collection('dc_profiles').getOne(people[i].id)).xp,11+i);
 const first=await root.collection('dc_achievements').getOne('scrollfirst0001');assert.equal(first.rarity,'Incomum');assert.equal(first.image_url,'/guild/achievements/primeiro-descobridor.webp');
 await stop();await start(backendArgs);assert.equal((await root.collection('dc_profile_achievements').getFullList()).length,4);
});
