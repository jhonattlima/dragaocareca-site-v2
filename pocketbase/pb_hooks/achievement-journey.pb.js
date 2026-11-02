// Derived achievements commit with their validated source record, without granting extra XP.
onRecordCreate(e=>{
 const lib=require(__hooks+'/lib/journey-achievements.js');if(!lib.enabled(e.app))return e.next();
 const original=e.app;try{original.runInTransaction(app=>{e.app=app;e.next();lib.reconcile(app,e.record.getString('profile_id'));});}finally{e.app=original;}
},'dc_quest_log','dc_film_reviews','dc_scroll_finds');
onRecordUpdate(e=>{
 const lib=require(__hooks+'/lib/journey-achievements.js');if(!lib.enabled(e.app))return e.next();
 const original=e.app;try{original.runInTransaction(app=>{e.app=app;e.next();lib.reconcile(app,e.record.getString('profile_id'));});}finally{e.app=original;}
},'dc_quest_log','dc_film_reviews','dc_scroll_finds');
