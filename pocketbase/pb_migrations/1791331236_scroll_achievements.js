// Two lifetime achievements, independent of the event's configurable XP rewards.
migrate(app=>{
 const feats=require(__hooks+'/lib/scroll-achievements.js'),collection=app.findCollectionByNameOrId('dc_achievements');
 for(const spec of feats.DEFINITIONS){
  let record;try{record=app.findRecordById(collection.id,spec.id);}catch(_){}
  if(record)continue;
  record=new Record(collection);for(const key of ['id','name','description','rarity','image_url'])record.set(key,spec[key]);record.set('category','Gincanas · Pergaminhos');record.set('active',true);app.save(record);
 }
 // Count prior discoveries too; saving a copy to the personal archive is not required.
 for(const find of app.findRecordsByFilter('dc_scroll_finds','id != ""','created',0,0)){
  const at=Date.parse(find.getString('created').replace(' ','T'));
  feats.grant(app,find.getString('profile_id'),find.getBool('first'),Number.isFinite(at)?at:Date.now());
 }
},()=>{throw new Error('Preserve os feitos concedidos e o histórico; use um backup para reverter.');});
