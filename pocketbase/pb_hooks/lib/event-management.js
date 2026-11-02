const scrollAchievements=require(__hooks+'/lib/scroll-achievements.js');
const rows=(app,name,filter='',params={})=>app.findRecordsByFilter(name,filter,'created',0,0,params);
const string=(value,max,required=false)=>{const s=String(value||'').trim();if(s.length>max||required&&!s)throw new BadRequestError('Preencha os campos obrigatórios e respeite os limites.');return s;};
const amount=v=>{const n=Number(v||0);if(!Number.isInteger(n)||n<0||n>10000)throw new BadRequestError('XP deve ser um inteiro entre0e10000.');return n;};
function member(auth){if(!auth||auth.getString('status')!=='active'||auth.getString('role')==='pending')throw new ForbiddenError('Entre com uma conta aprovada.');}
function admin(auth){member(auth);if(auth.getString('role')!=='admin')throw new ForbiddenError('Acesso da administração.');}
const value=(r,k)=>r.getString(k);
function audit(app,auth,action,target,details){const r=new Record(app.findCollectionByNameOrId('dc_management_audit'));r.set('actor',auth.id);r.set('action',action);r.set('target',target);r.set('details',details);app.save(r);}
function award(app,id,key,xp){const log=new Record(app.findCollectionByNameOrId('dc_quest_log'));log.set('profile_id',id);log.set('quest',key);log.set('xp',xp);log.set('score',1);log.set('total',1);app.save(log);const p=app.findRecordById('dc_profiles',id);p.set('xp',p.getInt('xp')+xp);app.save(p);}
const serialize=r=>r.publicExport();
function eventState(r,now){const start=Date.parse(value(r,'starts_at')),end=Date.parse(value(r,'ends_at'));return !r.getBool('published')?'draft':now<start-86400000?'hidden':now<start?'countdown':now<end?'active':'ended';}
function publicEvents(app,auth,now=Date.now()){
 member(auth);return rows(app,'dc_events').flatMap(r=>{const state=eventState(r,now);if(!['active','countdown'].includes(state))return[];const items=rows(app,'dc_event_scrolls','event = {:e}',{e:r.id});const found=rows(app,'dc_scroll_finds','profile_id = {:p}',{p:auth.id});return[{id:r.id,title:value(r,'title'),start:Date.parse(value(r,'starts_at')),end:Date.parse(value(r,'ends_at')),state,total:items.length,found:items.filter(i=>found.some(f=>value(f,'item')===i.id)).length,serverNow:now}];});
}
function discover(app,profileId,objectId,now=Date.now()){
 const found=[];app.runInTransaction(tx=>{const auth=tx.findRecordById('dc_profiles',profileId);member(auth);
 for(const item of rows(tx,'dc_event_scrolls','object_id = {:o}',{o:objectId})){
  const event=tx.findRecordById('dc_events',value(item,'event'));if(eventState(event,now)!=='active')continue;
  const old=rows(tx,'dc_scroll_finds','item = {:i} && profile_id = {:p}',{i:item.id,p:auth.id})[0];
  if(old){found.push({...serialize(old),content:JSON.parse(value(old,'snapshot'))});continue;}
  const first=!value(item,'first_profile');let content=JSON.parse(value(item,'released')||'null');
  if(first){const scroll=tx.findRecordById('dc_scroll_bank',value(item,'scroll'));content={title:value(scroll,'title'),body:value(scroll,'body'),author:value(scroll,'author'),wiki_place:value(scroll,'wiki_place'),discoverer:value(auth,'character_name')||value(auth,'display_name'),released_at:now};item.set('first_profile',auth.id);item.set('released',content);tx.save(item);}
  const xp=event.getInt('xp')+(first?event.getInt('first_bonus'):0),f=new Record(tx.findCollectionByNameOrId('dc_scroll_finds'));f.set('item',item.id);f.set('profile_id',auth.id);f.set('snapshot',content);f.set('first',first);f.set('xp',xp);tx.save(f);award(tx,auth.id,'scroll:'+item.id,xp);scrollAchievements.grant(tx,auth.id,first,now);found.push({...serialize(f),content});
 }
 });return found;
}
function saveScroll(app,auth,id){member(auth);const f=app.findRecordById('dc_scroll_finds',id);if(value(f,'profile_id')!==auth.id)throw new ForbiddenError();f.set('saved',true);app.save(f);return{ok:true};}
function saveAdmin(app,auth,kind,body,files,catalog){admin(auth);let output;app.runInTransaction(tx=>{
 const collections={scroll:'dc_scroll_bank',event:'dc_events',quest:'dc_manual_quests'},name=collections[kind];if(!name)throw new BadRequestError();const old=body.id?tx.findRecordById(name,String(body.id)):null,r=old||new Record(tx.findCollectionByNameOrId(name)),before=old?JSON.parse(JSON.stringify(serialize(old))):null;
 r.set('title',string(body.title,160,true));
 if(kind==='scroll'){r.set('body',string(body.body,30000,true));r.set('author',string(body.author,120,true));const place=String(body.wiki_place);if(!catalog.places.some(p=>p.id===place))throw new BadRequestError('Selecione um local da wiki.');r.set('wiki_place',place);r.set('archived',body.archived===true);}
 if(kind==='event'){
  const start=Date.parse(String(body.starts_at)),end=Date.parse(String(body.ends_at));if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw new BadRequestError('Informe início e término válidos.');
  if(old&&rows(tx,'dc_scroll_finds').some(f=>rows(tx,'dc_event_scrolls','event = {:e}',{e:r.id}).some(i=>i.id===value(f,'item')))&&start!==Date.parse(value(old,'starts_at')))throw new BadRequestError('Após descobertas, preserve o início; ajuste o término.');
  const items=Array.isArray(body.items)?body.items:[];if(!items.length||items.length>50)throw new BadRequestError('Selecione de1a50pergaminhos.');
  if(new Set(items.map(i=>i.scroll)).size!==items.length||new Set(items.map(i=>i.object_id)).size!==items.length)throw new BadRequestError('Cada pergaminho deve ter um esconderijo diferente.');
  items.forEach(i=>{const s=tx.findRecordById('dc_scroll_bank',String(i.scroll));if(s.getBool('archived')||!catalog.objects.some(o=>o.id===i.object_id))throw new BadRequestError('Pergaminho ou móvel indisponível.');});
  if(old&&eventState(old,Date.now())==='active'){
   const current=rows(tx,'dc_event_scrolls','event = {:e}',{e:r.id});if(JSON.stringify(current.map(i=>[value(i,'scroll'),value(i,'object_id')]).sort())!==JSON.stringify(items.map(i=>[i.scroll,i.object_id]).sort()))throw new BadRequestError('Durante o evento, altere o prazo; preserve os esconderijos.');
  }
  r.set('starts_at',new Date(start).toISOString());r.set('ends_at',new Date(end).toISOString());r.set('published',body.published===true);r.set('xp',amount(body.xp));r.set('first_bonus',amount(body.first_bonus));tx.save(r);
  const current=rows(tx,'dc_event_scrolls','event = {:e}',{e:r.id});
  for(const i of current)if(!items.some(n=>n.scroll===value(i,'scroll')&&n.object_id===value(i,'object_id'))){if(value(i,'first_profile'))throw new BadRequestError('Preserve os pergaminhos descobertos.');tx.delete(i);}
  for(const i of items)if(!current.some(n=>value(n,'scroll')===i.scroll&&value(n,'object_id')===i.object_id)){const n=new Record(tx.findCollectionByNameOrId('dc_event_scrolls'));n.set('event',r.id);n.set('scroll',i.scroll);n.set('object_id',i.object_id);tx.save(n);}
 }
 if(kind==='quest'){
  r.set('description',string(body.description,10000,true));if(!['none','text','photo'].includes(body.proof)||!['once','daily','weekly','interval'].includes(body.repeat)||!['all','guilder'].includes(body.audience))throw new BadRequestError('Opções inválidas.');
  for(const k of ['proof','repeat','audience'])r.set(k,body[k]);r.set('xp',amount(body.xp));r.set('published',body.published===true);
  const hours=Number(body.interval_hours||24);if(!Number.isInteger(hours)||hours<1||hours>87600)throw new BadRequestError('Intervalo inválido.');r.set('interval_hours',hours);
  for(const k of ['starts_at','ends_at']){if(body[k]&&!Number.isFinite(Date.parse(body[k])))throw new BadRequestError('Data inválida.');r.set(k,body[k]||'');}
  if(body.starts_at&&body.ends_at&&Date.parse(body.ends_at)<=Date.parse(body.starts_at))throw new BadRequestError('Término deve vir após início.');if(files.length)r.set('image',files);
 }
 tx.save(r);audit(tx,auth,'save:'+kind,r.id,{before,after:serialize(r)});output=serialize(r);
 });return output;}
function cycle(q,now){const day=Math.floor((now-10800000)/86400000),repeat=value(q,'repeat');return repeat==='once'?'once':repeat==='daily'?String(day):repeat==='weekly'?String(Math.floor((day+3)/7)):String(now);}
function submit(app,auth,body,files,now=Date.now()){
 member(auth);let output;app.runInTransaction(tx=>{const q=tx.findRecordById('dc_manual_quests',String(body.quest)),start=Date.parse(value(q,'starts_at')),end=Date.parse(value(q,'ends_at'));
 if(!q.getBool('published')||Number.isFinite(start)&&now<start||Number.isFinite(end)&&now>=end||value(q,'audience')==='guilder'&&!['guilder','admin'].includes(value(auth,'role')))throw new ForbiddenError('Missão indisponível para esta conta ou neste horário.');
 const previous=rows(tx,'dc_manual_submissions','quest = {:q} && profile_id = {:p}',{q:q.id,p:auth.id}).sort((a,b)=>Date.parse(value(b,'created'))-Date.parse(value(a,'created')));
 if(value(q,'repeat')==='interval'&&previous[0]&&now-Date.parse(value(previous[0],'created'))<q.getInt('interval_hours')*3600000)throw new BadRequestError('Aguarde o intervalo desta missão.');
 const c=cycle(q,now);if(previous.some(p=>value(p,'cycle')===c))throw new BadRequestError('Você já enviou esta missão neste período.');
 const text=string(body.text,3000);if(value(q,'proof')==='text'&&!text||value(q,'proof')==='photo'&&files.length!==1)throw new BadRequestError('Envie a comprovação solicitada.');
 const r=new Record(tx.findCollectionByNameOrId('dc_manual_submissions'));r.set('quest',q.id);r.set('profile_id',auth.id);r.set('cycle',c);r.set('text',text);if(files.length)r.set('photo',files);r.set('xp',q.getInt('xp'));tx.save(r);award(tx,auth.id,'manual:'+r.id,q.getInt('xp'));output=serialize(r);
 });return output;
}
function revoke(app,auth,body){admin(auth);const reason=string(body.reason,1000,true);app.runInTransaction(tx=>{const r=tx.findRecordById('dc_manual_submissions',String(body.id));if(r.getBool('revoked'))return;const log=tx.findFirstRecordByFilter('dc_quest_log','quest = {:q}',{q:'manual:'+r.id});const xp=log.getInt('xp');log.set('xp',0);log.set('score',0);tx.save(log);const p=tx.findRecordById('dc_profiles',value(r,'profile_id'));p.set('xp',Math.max(0,p.getInt('xp')-xp));tx.save(p);r.set('revoked',true);r.set('reason',reason);tx.save(r);audit(tx,auth,'revoke:quest',r.id,{xp,reason});});return{ok:true};}
module.exports={rows,member,admin,eventState,publicEvents,discover,saveScroll,saveAdmin,submit,revoke,serialize};
