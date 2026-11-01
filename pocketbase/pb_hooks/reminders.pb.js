routerAdd('GET','/api/dc/reminders',e=>{
 const auth=e.auth;if(auth.getString('status')!=='active')throw new ForbiddenError('Aguarde aprovação.');
 if(auth.getString('role')!=='pending')require(__hooks+'/lib/reminders.js').generate(e.app,auth);
 require(__hooks+'/lib/birthdays.js').generate(e.app,auth);
 let enabled=true;try{enabled=e.app.findFirstRecordByFilter('dc_reminder_preferences','profile_id = {:p}',{p:auth.id}).getBool('enabled');}catch(_){}
 const rows=e.app.findRecordsByFilter('dc_notifications','profile_id = {:p}','-created',30,0,{p:auth.id});
 return e.json(200,{enabled,notifications:rows.map(r=>({id:r.id,title:r.getString('title'),body:r.getString('body'),read:r.getBool('read'),slot:r.getString('slot'),path:r.getString('path')||'/quests',at:Date.parse(r.getString('created').replace(' ','T'))}))});
},$apis.requireAuth('dc_profiles'));
routerAdd('POST','/api/dc/reminders',e=>{
 const auth=e.auth;if(auth.getString('status')!=='active')throw new ForbiddenError('Aguarde aprovação.');
 const body=e.requestInfo().body||{},lib=require(__hooks+'/lib/reminders.js');
 if(typeof body.enabled==='boolean'){
  let row;try{row=e.app.findFirstRecordByFilter('dc_reminder_preferences','profile_id = {:p}',{p:auth.id});}catch(_){row=new Record(e.app.findCollectionByNameOrId('dc_reminder_preferences'));row.set('profile_id',auth.id);}
  row.set('enabled',body.enabled);e.app.save(row);
 }
 if(body.read===true)e.app.findRecordsByFilter('dc_notifications','profile_id = {:p} && read = false','',0,0,{p:auth.id}).forEach(r=>{r.set('read',true);e.app.save(r);});
 if(body.unsubscribe){let row;try{row=e.app.findFirstRecordByFilter('dc_push_subscriptions','endpoint = {:e} && profile_id = {:p}',{e:String(body.unsubscribe),p:auth.id});}catch(_){}if(row)e.app.delete(row);}
 if(body.subscription){
  const s=body.subscription;
  if(!lib.allowedEndpoint(s.endpoint)||!s.keys||!/^[-_a-zA-Z0-9]{80,100}$/.test(s.keys.p256dh)||!/^[-_a-zA-Z0-9]{20,30}$/.test(s.keys.auth))throw new BadRequestError('Inscrição de notificações inválida.');
  let row;try{row=e.app.findFirstRecordByFilter('dc_push_subscriptions','endpoint = {:e}',{e:s.endpoint});}catch(_){}
  if(!row){if(e.app.findRecordsByFilter('dc_push_subscriptions','profile_id = {:p}','',6,0,{p:auth.id}).length>=5)throw new BadRequestError('Limite de cinco aparelhos.');row=new Record(e.app.findCollectionByNameOrId('dc_push_subscriptions'));}
  // A shared browser belongs to its current signed-in member, never to an earlier account.
  row.set('profile_id',auth.id);row.set('endpoint',s.endpoint);row.set('p256dh',s.keys.p256dh);row.set('auth',s.keys.auth);e.app.save(row);
 }
 return e.json(200,{ok:true});
},$apis.requireAuth('dc_profiles'),$apis.bodyLimit(8192));

// The dispatcher has a dedicated server-only shared key; never use a member token here.
routerAdd('POST','/api/dc/reminders/dispatch',e=>{
 const secret=$os.getenv('PUSH_DISPATCH_SECRET');if(secret.length<32||e.request.header.get('X-Guild-Dispatch')!==secret)throw new ForbiddenError('Acesso negado.');
 const body=e.requestInfo().body||{};
 if(body.ack){const row=e.app.findRecordById('dc_push_deliveries',String(body.ack));if(body.expired){try{e.app.delete(e.app.findRecordById('dc_push_subscriptions',row.getString('subscription')));}catch(_){}}else{row.set('sent',body.sent===true);row.set('lease',body.sent?0:Date.now()+300000);e.app.save(row);}return e.json(200,{ok:true});}
 const day=require(__hooks+'/lib/ranking-period.js').day(), jobs=[];
 e.app.runInTransaction(app=>{
 const yesterday=new Date(Date.now()-27*3600000).toISOString().slice(0,10);
 const notes=app.findRecordsByFilter('dc_notifications','slot ~ {:d} || slot ~ {:y}','created',0,0,{d:day+'@',y:yesterday+'@'});
 notes.forEach(note=>{
  if(jobs.length>=50)return;
  const id=note.getString('profile_id');let owner;try{owner=app.findRecordById('dc_profiles',id);}catch(_){return;}
  if(owner.getString('status')!=='active')return;
  try{if(!note.getString('slot').endsWith('@08') && !app.findFirstRecordByFilter('dc_reminder_preferences','profile_id = {:p}',{p:id}).getBool('enabled'))return;}catch(_){}
  app.findRecordsByFilter('dc_push_subscriptions','profile_id = {:p}','',0,0,{p:id}).forEach(sub=>{
   if(jobs.length>=50 || !require(__hooks+'/lib/reminders.js').pushFresh(note.getString('slot'),sub.getString('created')))return;
   let delivery;try{delivery=app.findFirstRecordByFilter('dc_push_deliveries','notification = {:n} && subscription = {:s}',{n:note.id,s:sub.id});}catch(_){}
   if(delivery&&(delivery.getBool('sent')||delivery.getFloat('lease')>Date.now()))return;
   if(!delivery){delivery=new Record(app.findCollectionByNameOrId('dc_push_deliveries'));delivery.set('notification',note.id);delivery.set('subscription',sub.id);}
   delivery.set('lease',Date.now()+300000);try{app.save(delivery);}catch(_){return;}
   jobs.push({id:delivery.id,subscription:{endpoint:sub.getString('endpoint'),keys:{auth:sub.getString('auth'),p256dh:sub.getString('p256dh')}},payload:{title:note.getString('title'),body:note.getString('body'),tag:'guilda-'+note.getString('slot'),path:note.getString('path')||'/quests'}});
  });
 }); });return e.json(200,{jobs});
},$apis.bodyLimit(4096));

cronAdd('guilda_mission_reminders','*/5 * * * *',()=>{
 const lib=require(__hooks+'/lib/reminders.js');
 $app.findRecordsByFilter('dc_profiles','status = "active"','',0,0).forEach(p=>{if(p.getString('role')!=='pending')lib.generate($app,p);require(__hooks+'/lib/birthdays.js').generate($app,p);});
 const secret=$os.getenv('PUSH_DISPATCH_SECRET'),url=$os.getenv('PUSH_DISPATCH_URL');
 if(secret.length>=32&&url){try{$http.send({url,method:'POST',headers:{'X-Guild-Dispatch':secret},timeout:50});}catch(_){$app.logger().warn('Envio push temporariamente indisponível; os lembretes continuam no site.');}}
});
