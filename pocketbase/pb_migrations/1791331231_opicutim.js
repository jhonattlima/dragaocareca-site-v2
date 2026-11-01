// Explicit pre-registration requested by the administrator; this is NOT a supporter import.
migrate(app=>{
 const profiles=app.findCollectionByNameOrId('dc_profiles'),field=profiles.fields.getByName('tavern_character');
 if(field.values.indexOf('opicutim')<0){field.values=[...field.values,'opicutim'];app.save(profiles);}
 const phone='+5519993005878',key=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
 const rows=app.findAllRecords('dc_profiles'),matches=rows.filter(p=>p.getString('phone')===phone||key(p.getString('display_name'))==='opicutim'||key(p.getString('character_name'))==='opicutim');
 if(matches.length>1)throw new Error('Opicutim: cadastro ambíguo; conferir duplicatas antes de aplicar.');
 let p=matches[0];
 if(p&&(p.getString('status')!=='active'||(p.getString('phone')&&p.getString('phone')!==phone)||(p.getString('tavern_character')&&p.getString('tavern_character')!=='opicutim')))throw new Error('Opicutim: conflito com cadastro existente; conferir com a equipe.');
 if(!p){p=new Record(profiles);p.set('email',$security.randomString(24).toLowerCase()+'@noemail.invalid');p.setPassword($security.randomString(48));p.set('slug','opicutim-'+$security.randomString(5).toLowerCase());p.set('account_linked',false);p.set('status','active');p.set('role','teleouvinte');p.set('species','Ser invisível');}
 // Never change existing support records or promote an existing account.
 if(p.getString('role')!=='teleouvinte')throw new Error('Opicutim: papel existente diferente de teleouvinte; conferir com a equipe.');
 p.set('display_name','Opicutim');p.set('character_name','Opicutim');p.set('phone',phone);p.set('tavern_character','opicutim');app.save(p);
},_app=>{throw new Error('Preserve a conta e seu histórico; reverta por backup se necessário.');});
