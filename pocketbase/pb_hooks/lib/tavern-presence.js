const COOLDOWN=4*3600000;
function due(count,last,now){return Number.isInteger(count)&&count>=2&&count<=10000&&(!last||now-last>=COOLDOWN);}
function generate(app,count,now){
 const clock=now===undefined?Date.now():now;let created=0;
 if(!due(count,0,clock))return 0;
 app.runInTransaction(tx=>{
  let state;try{state=tx.findFirstRecordByFilter('dc_tavern_notice_state','key = "presence"');}catch(_){}
  if(state&&!due(count,state.getFloat('sent_at'),clock))return;
  const day=new Date(clock-10800000).toISOString().slice(0,10),slot=day+'@p'+clock.toString(36);
  tx.findRecordsByFilter('dc_profiles','status = "active" && role != "pending"','',0,0).forEach(p=>{
   const n=new Record(tx.findCollectionByNameOrId('dc_notifications'));n.set('profile_id',p.id);n.set('slot',slot);n.set('title','A Guilda está animada!');n.set('body','Tem '+count+' aventureiros na sede. O Tiamat guardou um lugar para você. Venha conversar!');n.set('path','/taverna');tx.save(n);created++;
  });
  if(!state){state=new Record(tx.findCollectionByNameOrId('dc_tavern_notice_state'));state.set('key','presence');}
  state.set('sent_at',clock);tx.save(state);
 });return created;
}
module.exports={COOLDOWN,due,generate};
