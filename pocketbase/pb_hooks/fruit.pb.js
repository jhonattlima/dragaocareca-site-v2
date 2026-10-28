// A photo and its XP log commit together; the unique daily log rejects concurrent double claims.
routerAdd('POST', '/api/dc/fruit', e => {
  const auth = e.auth;
  if (!auth || auth.getString('status') !== 'active' || auth.getString('role') === 'pending') throw new ForbiddenError('Aguarde a aprovação da conta.');
  const day = require(__hooks + '/lib/ranking-period.js').day();
  const key = 'fruta@' + day;
  let done;
  try { done = e.app.findFirstRecordByFilter('dc_quest_log', 'profile_id = {:p} && quest = {:q}', {p:auth.id,q:key}); } catch (_) {}
  if (done) return e.json(200, { already:true, xp:5 });
  const files = e.findUploadedFiles('photo');
  if (files.length !== 1) throw new BadRequestError('Envie uma foto da fruta.');
  const shared = String((e.requestInfo().body || {}).shared) === 'true';
  let photoId = '';
  e.app.runInTransaction(app => {
    const photo = new Record(app.findCollectionByNameOrId('dc_fruit_photos'));
    photo.set('profile_id',auth.id); photo.set('day',day); photo.set('photo',files); photo.set('shared',shared); app.save(photo); photoId=photo.id;
    const log = new Record(app.findCollectionByNameOrId('dc_quest_log'));
    log.set('profile_id',auth.id); log.set('quest',key); log.set('xp',5); log.set('score',1); log.set('total',1); app.save(log);
    const profile = app.findRecordById('dc_profiles',auth.id);
    profile.set('xp',app.findRecordsByFilter('dc_quest_log','profile_id = {:p}','',0,0,{p:auth.id}).reduce((sum,r)=>sum+r.getInt('xp'),0)); app.save(profile);
  });
  return e.json(200,{already:false,xp:5,id:photoId});
}, $apis.requireAuth('dc_profiles'), $apis.bodyLimit(9 * 1024 * 1024));
