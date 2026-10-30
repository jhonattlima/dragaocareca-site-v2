migrate(app=>{
 const profiles=app.findCollectionByNameOrId('dc_profiles');
 profiles.fields.add(new TextField({name:'support_roster_key',max:40}));profiles.fields.add(new TextField({name:'portrait_default',max:180}));
 profiles.indexes.push("CREATE UNIQUE INDEX idx_support_roster_key ON dc_profiles (support_roster_key) WHERE support_roster_key != ''");app.save(profiles);
 const admin='@request.auth.id != "" && @request.auth.role = "admin" && @request.auth.status = "active"';
 app.save(new Collection({name:'dc_support_reconciliation',type:'base',listRule:admin,viewRule:admin,createRule:null,updateRule:null,deleteRule:null,
  fields:[{name:'source_key',type:'text',required:true},{name:'profile_id',type:'relation',collectionId:profiles.id,maxSelect:1},{name:'result',type:'text'},{name:'snapshot',type:'json'},{name:'created',type:'autodate',onCreate:true}],indexes:['CREATE UNIQUE INDEX idx_support_reconciliation_source ON dc_support_reconciliation (source_key)']}));
 const helper=require(__hooks+'/lib/support-periods.js'),roster=require(__hooks+'/lib/support-roster.js'),portraits=require(__hooks+'/lib/character-portraits.js');
 const allowed=profiles.fields.getByName('tavern_character').values;
 function audit(source,p,result,snapshot){const r=new Record(app.findCollectionByNameOrId('dc_support_reconciliation'));r.set('source_key',source);if(p)r.set('profile_id',p.id);r.set('result',result);r.set('snapshot',snapshot);app.save(r);}
 for(const entry of ($os.getenv('DC_SUPPORT_IMPORT')==='0'?[]:roster)){
  const source='historico-20261021/'+entry.key;if(app.findRecordsByFilter('dc_support_reconciliation','source_key={:s}','',1,0,{s:source}).length)continue;
  let rows=app.findAllRecords('dc_profiles'),found=helper.match(rows,entry);
  if(found.length>1){audit(source,null,'ambiguous',{candidates:found.map(p=>p.id)});continue;}
  let p=found[0];if(p&&p.getString('status')!=='active'){audit(source,p,'blocked-preserved',{});continue;}
  const created=!p;
  if(!p){p=new Record(profiles);p.set('email',$security.randomString(24).toLowerCase()+'@noemail.invalid');p.setPassword($security.randomString(48));p.set('display_name',entry.name.replace(/[🌙🔥]/g,'').trim());p.set('slug','guilder-'+entry.key+'-'+$security.randomString(5).toLowerCase());p.set('role','guilder');p.set('status','active');p.set('account_linked',false);p.set('is_host',entry.host);}
  const previous={prior:p.getInt('support_months_prior'),character:p.getString('tavern_character'),created};
  p.set('support_roster_key',entry.key);
  if(!p.getString('tavern_character')&&allowed.indexOf(entry.key)>=0&&!rows.some(r=>r.id!==p.id&&r.getString('tavern_character')===entry.key))p.set('tavern_character',entry.key);
  portraits.apply(p);app.save(p);
  const periods=app.findRecordsByFilter('dc_support_periods','profile_id={:p}','',0,0,{p:p.id});
  previous.periods=periods.map(r=>({id:r.id,start_date:r.getString('start_date'),end_date:r.getString('end_date'),notes:r.getString('notes')}));
  const missing=helper.missingRanges(entry.periods,previous.periods);
  for(const span of missing){const r=new Record(app.findCollectionByNameOrId('dc_support_periods'));r.set('profile_id',p.id);r.set('start_date',span.start_date);r.set('end_date',span.end_date||'');r.set('notes','Histórico confirmado — importação R18; trecho não coberto pelos períodos existentes.');app.save(r);}
  p=app.findRecordById('dc_profiles',p.id);p.set('support_months_prior',0);app.save(p);require(__hooks+'/lib/validate.js').refreshSupport(app,p.id);
  previous.inserted=missing;audit(source,p,'imported',previous);
 }
 for(const p of app.findAllRecords('dc_profiles')){if(p.getString('status')!=='active')continue;portraits.apply(p);app.save(p);}
},_app=>{throw new Error('Preserve os períodos, contas e auditoria. Para reverter, restaure um backup anterior.');});
