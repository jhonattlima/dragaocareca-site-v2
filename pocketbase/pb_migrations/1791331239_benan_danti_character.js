// Benan Danti belongs to the existing Lucas Nunes Ogliari account; preserve role, contacts and history.
migrate(app=>{
 const collection=app.findCollectionByNameOrId('dc_profiles'),field=collection.fields.getByName('tavern_character');if(!field.values.includes('benan-danti')){field.values=[...field.values,'benan-danti'];app.save(collection);}
 const key=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const rows=app.findAllRecords('dc_profiles'),matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&(['lucasnunesogliari','lucasogliari'].includes(key(p.getString('display_name')))||p.getString('support_roster_key')==='lucas'));
 if(matches.length>1)throw new Error('Benan Danti: mais de uma conta de Lucas Ogliari; confira o vínculo.');if(!matches.length)return;const p=matches[0],current=p.getString('tavern_character');
 if(current&&current!=='benan-danti')throw new Error('Benan Danti: Lucas já tem outro personagem; preserve o vínculo e confira com o administrador.');
 if(rows.some(r=>r.id!==p.id&&r.getString('tavern_character')==='benan-danti'))throw new Error('Benan Danti já está vinculado a outra conta.');
 p.set('tavern_character','benan-danti');require(__hooks+'/lib/character-portraits.js').apply(p);app.save(p);
},()=>{throw new Error('Preserve conta, personagem e histórico; use backup para reverter.');});
