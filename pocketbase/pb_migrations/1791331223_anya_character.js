// Anya (R4) gets her Taverna character. Links the one active, unlinked account named for her, if exactly one.
migrate(app=>{
 const profiles=app.findCollectionByNameOrId('dc_profiles'),field=profiles.fields.getByName('tavern_character');
 if(field.values.indexOf('anya')<0){field.values=[...field.values,'anya'];app.save(profiles);}
 const key=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const names=['anya','ana-flavia','annia'];
 const rows=app.findAllRecords('dc_profiles');
 if(rows.some(p=>p.getString('tavern_character')==='anya'))return;
 const matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&!p.getString('tavern_character')&&[p.getString('display_name'),p.getString('character_name')].some(n=>names.indexOf(key(n))>=0));
 if(matches.length===1){matches[0].set('tavern_character','anya');app.save(matches[0]);}
},_app=>{throw new Error('Preserve os vínculos: restaure um backup para reverter.');});
