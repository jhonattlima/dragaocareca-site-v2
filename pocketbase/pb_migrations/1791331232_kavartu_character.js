// Kavartu's owner temporarily used ARE. Never reassign ARE's own account by character ID alone.
migrate(app=>{
 const collection=app.findCollectionByNameOrId('dc_profiles'),field=collection.fields.getByName('tavern_character');
 if(field.values.indexOf('kavartu')<0){field.values=[...field.values,'kavartu'];app.save(collection);}
 const key=v=>String(v||'').trim().toLowerCase();
 const rows=app.findAllRecords('dc_profiles');
 const matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&[p.getString('character_name'),p.getString('display_name')].some(v=>key(v)==='kavartu'));
 if(matches.length>1)throw new Error('Kavartu: mais de uma conta com esse nome; conferir antes de vincular.');
 if(!matches.length)return;
 const owner=matches[0],current=owner.getString('tavern_character');
 if(current==='kavartu')return;
 if(current&&current!=='are')throw new Error('Kavartu: conta já vinculada a outro personagem; conferir antes de substituir.');
 if(rows.some(p=>p.id!==owner.id&&p.getString('tavern_character')==='kavartu'))throw new Error('Kavartu: personagem já vinculado a outra conta.');
 owner.set('tavern_character','kavartu');app.save(owner);
},_app=>{throw new Error('Preserve os vínculos e o histórico; restaure um backup para reverter.');});
