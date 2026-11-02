// Sora belongs to the existing approved Gabriel Sorato/Sora account. Never create a new account or change its role.
migrate(app=>{
 const collection=app.findCollectionByNameOrId('dc_profiles'),field=collection.fields.getByName('tavern_character');if(field.values.indexOf('sora')<0){field.values=[...field.values,'sora'];app.save(collection);}
 const key=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const rows=app.findAllRecords('dc_profiles'),matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&(key(p.getString('character_name'))==='sora'||key(p.getString('display_name'))==='gabrielsorato'));
 if(matches.length>1)throw new Error('Sora: há mais de uma conta correspondente; confira o vínculo antes de publicar.');if(!matches.length)return;const p=matches[0],current=p.getString('tavern_character');
 if(current&&current!=='sora')throw new Error('Sora: a conta já tem outro personagem; preserve o vínculo e confira com o administrador.');
 if(rows.some(r=>r.id!==p.id&&r.getString('tavern_character')==='sora'))throw new Error('Sora já está vinculado a outra conta.');
 p.set('tavern_character','sora');require(__hooks+'/lib/character-portraits.js').apply(p);app.save(p);
},()=>{throw new Error('Preserve a conta, o personagem e o histórico; use um backup para reverter.');});
