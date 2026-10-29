// One-time authorization explicitly approved by the user: Galdrim and Rodrigo Molina.
// Permission is persisted on immutable accounts; renaming a sheet never grants it later.
migrate(app=>{
  const profiles=app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new BoolField({name:'tavern_master'}));
  profiles.updateRule=profiles.updateRule.replace('@request.body.tavern_character:changed = false','@request.body.tavern_character:changed = false && @request.body.tavern_master:changed = false');
  app.save(profiles);
  const key=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const aliases={galdrim:'galdrim',rodrigo:'molina','rodrigo-molina':'molina',molina:'molina'};
  const rows=app.findAllRecords('dc_profiles'),matches={galdrim:[],molina:[]};
  for(const record of rows){
    if(record.getString('role')!=='admin'||record.getString('status')!=='active')continue;
    const groups=[...new Set(['tavern_character','character_name','display_name'].map(field=>aliases[key(record.getString(field))]).filter(Boolean))];
    if(groups.length!==1)continue;
    const group=groups[0],assigned=record.getString('tavern_character');
    if(assigned && assigned!==group)continue;
    matches[group].push(record);
  }
  for(const group of Object.keys(matches)){
    if(matches[group].length!==1)continue;
    const record=matches[group][0];record.set('tavern_master',true);
    if(!record.getString('tavern_character')&&!rows.some(other=>other.id!==record.id&&other.getString('tavern_character')===group))record.set('tavern_character',group);
    app.save(record);
  }
},app=>{
  const profiles=app.findCollectionByNameOrId('dc_profiles');
  profiles.updateRule=profiles.updateRule.replace(' && @request.body.tavern_master:changed = false','');
  profiles.fields.removeByName('tavern_master');app.save(profiles);
});
