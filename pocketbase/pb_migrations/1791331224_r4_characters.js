// The last R4 cast gets Taverna characters. Each links the one active, unlinked account named for
// it, if exactly one; anything else stays for the Mestre to link by hand.
migrate(app=>{
 const ids={
  'sr-composto':['sr-composto','marcos-guilherme'],
  'olziro':['olziro','olziro-senhorinha'],
  'mr-flowers':['mr-flowers','gabriel-floriano'],
  'pramex':['pramex'],
  'ultra-mesmo':['ultra-mesmo','ultrarsnh'],
  'mana-francis':['mana-francis'],
 };
 const profiles=app.findCollectionByNameOrId('dc_profiles'),field=profiles.fields.getByName('tavern_character');
 const missing=Object.keys(ids).filter(id=>field.values.indexOf(id)<0);
 if(missing.length){field.values=[...field.values,...missing];app.save(profiles);}
 const key=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const rows=app.findAllRecords('dc_profiles');
 for(const id of Object.keys(ids)){
  if(rows.some(p=>p.getString('tavern_character')===id))continue;
  const matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&!p.getString('tavern_character')&&[p.getString('display_name'),p.getString('character_name')].some(n=>ids[id].indexOf(key(n))>=0));
  if(matches.length===1){matches[0].set('tavern_character',id);app.save(matches[0]);}
 }
},_app=>{throw new Error('Preserve os vínculos: restaure um backup para reverter.');});
