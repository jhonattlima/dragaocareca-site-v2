// Immutable account-to-character ownership. Never infer this from names at future logins.
migrate(app => {
  const ids=["galdrim", "are", "astatine", "bron", "darini", "edgar", "frederik", "gus", "junna", "misty", "nuggets", "oria", "rodoy", "tiamat", "troah", "wal", "zores", "molina"];
  const profiles=app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new SelectField({name:'tavern_character',maxSelect:1,values:ids}));
  profiles.updateRule=profiles.updateRule.replace('@request.body.sheet_sealed:changed = false','@request.body.sheet_sealed:changed = false && @request.body.tavern_character:changed = false');
  profiles.indexes.push("CREATE UNIQUE INDEX idx_tavern_character_owner ON dc_profiles (tavern_character) WHERE tavern_character != ''");
  app.save(profiles);
  const aliases={"oria": "oria", "vikt": "oria", "rafael-darini": "darini", "frederik-snayder": "frederik", "wal-killer": "wal", "mipratti": "astatine", "mirian": "astatine", "dial": "nuggets", "igor": "nuggets", "may": "misty"};
  const key=value=>String(value||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const matches={};
  for(const record of app.findAllRecords('dc_profiles')) {
    if(record.getString('status')!=='active')continue;
    const name=key(record.getString('character_name')||record.getString('display_name'));
    const id=aliases[name]||name;
    if(ids.indexOf(id)<0)continue;
    (matches[id]||(matches[id]=[])).push(record);
  }
  for(const id of Object.keys(matches)) {
    if(matches[id].length!==1)continue;
    const record=matches[id][0];record.set('tavern_character',id);app.save(record);
  }
}, app => {
  const profiles=app.findCollectionByNameOrId('dc_profiles');
  profiles.indexes=profiles.indexes.filter(index=>index.indexOf('idx_tavern_character_owner')<0);
  profiles.updateRule=profiles.updateRule.replace(' && @request.body.tavern_character:changed = false','');
  profiles.fields.removeByName('tavern_character');app.save(profiles);
});
