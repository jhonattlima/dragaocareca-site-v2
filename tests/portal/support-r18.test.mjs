import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readdir,cp,rm} from 'node:fs/promises';import {spawn,execFile} from 'node:child_process';import {promisify} from 'node:util';import {randomBytes} from 'node:crypto';import {createServer} from 'node:net';import path from 'node:path';import PocketBase,{BaseAuthStore} from 'pocketbase';
import {binaryPath,backendArgs,projectRoot} from '../../scripts/pocketbase.mjs';import support from '../../pocketbase/pb_hooks/lib/support-periods.js';import rules from '../../pocketbase/pb_hooks/lib/rules.js';
const execute=promisify(execFile),client=url=>{const p=new PocketBase(url,new BaseAuthStore());p.autoCancellation(false);return p;};
async function free(){const s=createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;}
test('períodos: preserva linhas manuais, preenche só lacunas e mantém o trecho aberto',()=>{
 const wanted=[{start_date:'2023-06-09',end_date:null}],manual=[{start_date:'2024-01-01',end_date:'2024-01-31'},{start_date:'2026-01-01',end_date:null}];
 assert.deepEqual(support.missingRanges(wanted,manual),[{start_date:'2023-06-09',end_date:'2023-12-31'},{start_date:'2024-02-01',end_date:'2025-12-31'}]);
 assert.deepEqual(support.missingRanges(wanted,[...manual,...support.missingRanges(wanted,manual)]),[]);
 assert.deepEqual(support.missingRanges([{start_date:'2026-10-07',end_date:null}],[{start_date:'2026-10-08',end_date:null}]),[{start_date:'2026-10-07',end_date:'2026-10-07'}]);
 const month=[{start_date:'2026-09-28',end_date:null}];assert.equal(rules.supportMonths(month,'2026-10-29'),1);assert.equal(rules.supportMonths(month,'2026-11-29'),2);
});
test('R18 complementar: importar períodos e contas sem contato preservando personalizações',{timeout:60000},async t=>{
 const dir=await mkdtemp(path.join(projectRoot,'.local-taverna','support-r18-')),old=path.join(dir,'old'),data=path.join(dir,'data');await mkdir(old);
 const migrations=path.join(projectRoot,'pocketbase/pb_migrations');for(const name of await readdir(migrations))if(name<'1791331222')await cp(path.join(migrations,name),path.join(old,name));
 const args=['--hooksDir',path.join(projectRoot,'pocketbase/pb_hooks'),'--migrationsDir',old,'--automigrate=false'],env={...process.env,DC_SUPPORT_IMPORT:'1'},password=randomBytes(32).toString('hex'),port=await free(),url=`http://127.0.0.1:${port}`;let proc,output='';
 await execute(binaryPath,['superuser','create','support@example.test',password,'--dir',data,...args],{env});
 async function stop(){if(proc&&proc.exitCode===null){const done=new Promise(r=>proc.once('exit',r));proc.kill();await done;}}
 async function start(options){proc=spawn(binaryPath,['serve',`--http=127.0.0.1:${port}`,'--dir',data,...options,'--hooksWatch=false'],{stdio:['ignore','pipe','pipe'],env});proc.stdout.on('data',d=>output+=d);proc.stderr.on('data',d=>output+=d);for(let i=0;i<120;i++){if(proc.exitCode!==null)throw Error(output);try{if((await fetch(url+'/api/health')).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error(output);}
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true});});await start(args);
 const root=client(url);await root.collection('_superusers').authWithPassword('support@example.test',password);await root.collections.update('dc_profiles',{passwordAuth:{enabled:true,identityFields:['email']}});
 const rows={};for(const [i,name] of ['Galdrim','Anya','Olziro','Lucas Nunes Ogliari','Marcos Edgar Crowley','Pramex','Nyx','Filha de Jaci','Pessoa personalizada'].entries())rows[name]=await root.collection('dc_profiles').create({email:`before-${i}@example.test`,password,passwordConfirm:password,display_name:name,slug:`before-${i}`,role:name==='Galdrim'?'admin':'guilder',status:name==='Pramex'?'blocked':'active',avatar_url:name==='Pessoa personalizada'?'https://example.test/custom.png':'',tavern_character:name==='Pessoa personalizada'?'oria':''});
 await root.collection('dc_profiles').update(rows['Anya'].id,{support_months_prior:40,avatar_url:'https://example.test/anya-custom.png'});
 const manual=await root.collection('dc_support_periods').create({profile_id:rows['Lucas Nunes Ogliari'].id,start_date:'2025-10-08',end_date:'',notes:'Registro manual: não substituir'});
 await root.collection('dc_support_periods').create({profile_id:rows.Galdrim.id,start_date:'2023-06-09',end_date:''});
 await stop();await start(backendArgs);
 await t.test('datas reais em períodos, crédito anterior zerado com auditoria, sem contato inventado',async()=>{
  const anya=await root.collection('dc_profiles').getOne(rows.Anya.id);assert.equal(anya.support_months_prior,0);assert.equal(anya.avatar_url,'https://example.test/anya-custom.png');assert.equal(anya.portrait_default,'/guild/portraits/anya.png');
  const periods=await root.collection('dc_support_periods').getFullList({filter:`profile_id="${anya.id}"`});assert.deepEqual(periods.map(p=>[p.start_date,p.end_date]),[['2023-06-09','']]);assert.equal(anya.support_months,rules.supportMonths(periods));
  const audit=await root.collection('dc_support_reconciliation').getFirstListItem('source_key="historico-20261021/anya"');assert.equal(audit.snapshot.prior,40);
  const milk=await root.collection('dc_profiles').getFirstListItem('support_roster_key="fpmilk"');assert.equal(milk.phone,'');assert.match(milk.email,/@noemail\.invalid$/);assert.equal(milk.account_linked,false);assert.equal(milk.role,'guilder');assert.equal(milk.tavern_character,'fpmilk');assert.equal(milk.avatar_url,'/guild/portraits/fpmilk.png');
  const current=await root.collection('dc_support_periods').getFirstListItem(`profile_id="${milk.id}" && end_date=""`);assert.equal(current.start_date,'2023-09-08');assert.ok(milk.support_months>=37);
 });
 await t.test('registros manuais intactos, contas ambíguas/bloqueadas preservadas, Edgar conciliado',async()=>{
  const preserved=await root.collection('dc_support_periods').getOne(manual.id);assert.equal(preserved.start_date,'2025-10-08');assert.equal(preserved.end_date,'');assert.equal(preserved.notes,'Registro manual: não substituir');
  const lucas=await root.collection('dc_support_periods').getFullList({filter:`profile_id="${rows['Lucas Nunes Ogliari'].id}"`});assert.equal(lucas.length,2);assert.ok(lucas.some(r=>r.start_date==='2025-10-07'&&r.end_date==='2025-10-07'));
  const ambiguous=await root.collection('dc_support_reconciliation').getFirstListItem('source_key="historico-20261021/filha-jaci"');assert.equal(ambiguous.result,'ambiguous');assert.equal((await root.collection('dc_support_periods').getFullList({filter:`profile_id="${rows.Nyx.id}"`})).length,0);
  const blocked=await root.collection('dc_profiles').getOne(rows.Pramex.id);assert.equal(blocked.status,'blocked');assert.equal(blocked.support_roster_key,'');
  const edgar=await root.collection('dc_profiles').getOne(rows['Marcos Edgar Crowley'].id);assert.equal(edgar.support_roster_key,'edgar');assert.equal(edgar.tavern_character,'edgar');
  const custom=await root.collection('dc_profiles').getOne(rows['Pessoa personalizada'].id);assert.equal(custom.avatar_url,'https://example.test/custom.png');assert.equal(custom.portrait_default,'/guild/portraits/oria.png');
 });
 await t.test('padrão protegido, membro não vê auditoria, novo vínculo mantém a personalização',async()=>{
  const member=client(url);await member.collection('dc_profiles').authWithPassword(rows.Anya.email,password);
  await assert.rejects(member.collection('dc_profiles').update(rows.Anya.id,{portrait_default:'/guild/portraits/galdrim.png'}));await assert.rejects(member.collection('dc_profiles').update(rows.Anya.id,{support_roster_key:'galdrim'}));assert.equal((await member.collection('dc_support_reconciliation').getFullList()).length,0);
  const bron=await root.collection('dc_profiles').getFirstListItem('tavern_character="bron"');await root.collection('dc_profiles').update(bron.id,{tavern_character:''});
  const custom=rows['Pessoa personalizada'];await root.collection('dc_profiles').update(custom.id,{tavern_character:'bron'});const saved=await root.collection('dc_profiles').getOne(custom.id);assert.equal(saved.avatar_url,'https://example.test/custom.png');assert.equal(saved.portrait_default,'/guild/portraits/bron.png');
 });
 await t.test('reinício não duplica contas/períodos nem altera contato acrescentado depois',async()=>{
  const before=await root.collection('dc_profiles').getFullList(),periods=await root.collection('dc_support_periods').getFullList();await root.collection('dc_profiles').update(rows.Anya.id,{phone:'+5511987654321'});
  await stop();await start(backendArgs);assert.equal((await root.collection('dc_profiles').getFullList()).length,before.length);assert.equal((await root.collection('dc_support_periods').getFullList()).length,periods.length);assert.equal((await root.collection('dc_profiles').getOne(rows.Anya.id)).phone,'+5511987654321');
 });
});
