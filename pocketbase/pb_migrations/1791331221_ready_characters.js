migrate(app=>{
 const profiles=app.findCollectionByNameOrId('dc_profiles'),field=profiles.fields.getByName('tavern_character');
 field.values=["aleph", "are", "astatine", "bron", "darini", "diego", "edgar", "filha-jaci", "fpmilk", "frederik", "galdrim", "gus", "junna", "misty", "nuggets", "oria", "rodoy", "tiamat", "troah", "wal", "zores", "molina"];app.save(profiles);
 const key=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const aliases={'aleph':'aleph','leo':'aleph','leonardo':'aleph','diego':'diego','ego-ego':'diego','ego-ego-diego':'diego','filha-de-jaci':'filha-jaci','filha-jaci':'filha-jaci','nyx':'filha-jaci','fpmilk':'fpmilk','felipe-milk':'fpmilk'};
 const rows=app.findAllRecords('dc_profiles');
 for(const id of ['aleph','diego','filha-jaci','fpmilk']){
  if(rows.some(p=>p.getString('tavern_character')===id))continue;
  const matches=rows.filter(p=>p.getString('status')==='active'&&p.getString('role')!=='pending'&&!p.getString('tavern_character')&&[p.getString('display_name'),p.getString('character_name')].some(n=>aliases[key(n)]===id));
  if(matches.length===1){matches[0].set('tavern_character',id);app.save(matches[0]);}
 }
},_app=>{throw new Error('Preserve os vínculos: restaure um backup para reverter.');});
