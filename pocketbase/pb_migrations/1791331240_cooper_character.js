// Cooper belongs to the existing Vinícius Matos account; preserve role, contacts and history.
migrate(app=>{
 const collection=app.findCollectionByNameOrId('dc_profiles'),field=collection.fields.getByName('tavern_character');if(!field.values.includes('cooper')){field.values=[...field.values,'cooper'];app.save(collection);}
 const key=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const rows=app.findAllRecords('dc_profiles'),matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&(['viniciusmatos'].includes(key(p.getString('display_name')))||p.getString('support_roster_key')==='vinicius-matos'));
 if(matches.length>1)throw new Error('Cooper: mais de uma conta de Vinícius Matos; confira o vínculo.');if(!matches.length)return;const p=matches[0],current=p.getString('tavern_character');
 if(current&&current!=='cooper')throw new Error('Cooper: Vinícius já tem outro personagem; preserve o vínculo e confira com o administrador.');
 if(rows.some(r=>r.id!==p.id&&r.getString('tavern_character')==='cooper'))throw new Error('Cooper já está vinculado a outra conta.');
 p.set('tavern_character','cooper');require(__hooks+'/lib/character-portraits.js').apply(p);app.save(p);
},()=>{throw new Error('Preserve conta, personagem e histórico; use backup para reverter.');});
