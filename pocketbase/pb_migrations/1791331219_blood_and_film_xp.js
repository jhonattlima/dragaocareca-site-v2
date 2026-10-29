// New photo quest and exactly-once rewards for every existing distinct film rating.
migrate(app=>{
  const profiles=app.findCollectionByNameOrId('dc_profiles');
  const active='@request.auth.id != "" && @request.auth.status = "active" && @request.auth.role != "pending"';
  const readable='('+active+') && (profile_id = @request.auth.id || shared = true || @request.auth.role = "admin")';
  app.save(new Collection({name:'dc_blood_photos',type:'base',listRule:readable,viewRule:readable,createRule:null,updateRule:null,deleteRule:null,
    fields:[
      {name:'profile_id',type:'relation',collectionId:profiles.id,maxSelect:1,required:true,cascadeDelete:true},
      {name:'day',type:'text',required:true,max:10},
      {name:'next_day',type:'text',required:true,max:10},
      {name:'photo',type:'file',required:true,maxSelect:1,maxSize:8388608,protected:true,mimeTypes:['image/jpeg','image/png','image/webp']},
      {name:'shared',type:'bool'},{name:'created',type:'autodate',onCreate:true}
    ],indexes:['CREATE UNIQUE INDEX idx_blood_day ON dc_blood_photos (profile_id, day)']
  }));
  const logs=app.findCollectionByNameOrId('dc_quest_log');
  logs.fields.add(new BoolField({name:'film_reward'}));app.save(logs);
  const totals={};
  for(const review of app.findAllRecords('dc_film_reviews')){
    const id=review.getString('profile_id'),film=review.getString('film_id');if(!id||!film)continue;
    const key='filmao@'+film;
    if(app.findRecordsByFilter('dc_quest_log','profile_id = {:p} && quest = {:q}','',1,0,{p:id,q:key}).length)continue;
    const log=new Record(logs);log.set('profile_id',id);log.set('quest',key);log.set('xp',10);log.set('score',1);log.set('total',1);log.set('film_reward',true);
    const at=review.getString('created_at')||review.getString('created');if(at)log.set('created',at);
    app.save(log);totals[id]=(totals[id]||0)+10;
  }
  for(const id of Object.keys(totals)){const profile=app.findRecordById('dc_profiles',id);profile.set('xp',profile.getInt('xp')+totals[id]);app.save(profile);}
},_app=>{throw new Error('Esta revisão contém fotos e XP já concedidos. Preserve/exporte os dados ou restaure um backup anterior; não remova os créditos por reversão automática.');});
