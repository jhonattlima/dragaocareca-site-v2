routerAdd('POST','/api/dc/blood',e=>{
  const auth=e.auth;
  if(!auth||auth.getString('status')!=='active'||auth.getString('role')==='pending')throw new ForbiddenError('Aguarde a aprovação da conta.');
  const day=require(__hooks+'/lib/ranking-period.js').day();
  const nextDay=require(__hooks+'/lib/blood.js').nextBloodDay(day);
  const files=e.findUploadedFiles('photo');if(files.length!==1)throw new BadRequestError('Envie uma foto da doação.');
  const shared=String((e.requestInfo().body||{}).shared)==='true';
  let photoId='';
  e.app.runInTransaction(app=>{
    // Check again INSIDE the transaction, so simultaneous submissions cannot skip the interval.
    const latest=app.findRecordsByFilter('dc_blood_photos','profile_id = {:p}','-day',1,0,{p:auth.id})[0];
    if(latest&&day<latest.getString('next_day'))throw new BadRequestError('Próxima recompensa disponível em '+latest.getString('next_day')+'.');
    const photo=new Record(app.findCollectionByNameOrId('dc_blood_photos'));
    photo.set('profile_id',auth.id);photo.set('day',day);photo.set('next_day',nextDay);photo.set('photo',files);photo.set('shared',shared);app.save(photo);photoId=photo.id;
    const log=new Record(app.findCollectionByNameOrId('dc_quest_log'));
    log.set('profile_id',auth.id);log.set('quest','sangue@'+day);log.set('xp',75);log.set('score',1);log.set('total',1);app.save(log);
    const profile=app.findRecordById('dc_profiles',auth.id);profile.set('xp',profile.getInt('xp')+75);app.save(profile);
  });
  return e.json(200,{id:photoId,xp:75,next_day:nextDay});
},$apis.requireAuth('dc_profiles'),$apis.bodyLimit(9*1024*1024));
