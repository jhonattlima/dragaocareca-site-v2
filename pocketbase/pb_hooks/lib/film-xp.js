function enabled(app){return !!app.findCollectionByNameOrId('dc_quest_log').fields.getByName('film_reward');}
function reward(app,review){
  const id=review.getString('profile_id'),film=review.getString('film_id'),key='filmao@'+film;
  if(!id||!film)return;
  if(app.findRecordsByFilter('dc_quest_log','profile_id = {:p} && quest = {:q}','',1,0,{p:id,q:key}).length)return;
  const log=new Record(app.findCollectionByNameOrId('dc_quest_log'));
  log.set('profile_id',id);log.set('quest',key);log.set('xp',10);log.set('score',1);log.set('total',1);log.set('film_reward',true);app.save(log);
  const profile=app.findRecordById('dc_profiles',id);profile.set('xp',profile.getInt('xp')+10);app.save(profile);
}
module.exports={enabled,reward};
