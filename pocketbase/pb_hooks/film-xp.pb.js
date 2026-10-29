// Creation and reward share the SAME transaction. Editing, deleting or recreating a vote cannot pay twice.
onRecordCreate(e=>{
  const lib=require(__hooks+'/lib/film-xp.js');
  if(!lib.enabled(e.app))return e.next(); // Older migration fixtures have not enabled rewards yet.
  const original=e.app;
  try{original.runInTransaction(app=>{e.app=app;e.next();lib.reward(app,e.record);});}
  finally{e.app=original;}
},'dc_film_reviews');
