// The Taverna's bebeholder: a cuddle is free and as frequent as anyone likes, but the first one of the day
// pays 1 XP. The unique daily log rejects concurrent double claims.
routerAdd('POST', '/api/dc/taverna/bebeholder', e => {
  const auth = e.auth;
  if (!auth || auth.getString('status') !== 'active' || auth.getString('role') === 'pending') throw new ForbiddenError('Aguarde a aprovação da conta.');
  const key = 'bebeholder@' + require(__hooks + '/lib/ranking-period.js').day();
  let done;
  try { done = e.app.findFirstRecordByFilter('dc_quest_log', 'profile_id = {:p} && quest = {:q}', {p:auth.id,q:key}); } catch (_) {}
  if (done) return e.json(200, { already:true, xp:0 });
  try {
    e.app.runInTransaction(app => {
      const log = new Record(app.findCollectionByNameOrId('dc_quest_log'));
      log.set('profile_id',auth.id); log.set('quest',key); log.set('xp',1); log.set('score',1); log.set('total',1); app.save(log);
      const profile = app.findRecordById('dc_profiles',auth.id);
      profile.set('xp',app.findRecordsByFilter('dc_quest_log','profile_id = {:p}','',0,0,{p:auth.id}).reduce((sum,r)=>sum+r.getInt('xp'),0)); app.save(profile);
    });
  } catch (_) { return e.json(200, { already:true, xp:0 }); }
  return e.json(200, { already:false, xp:1 });
}, $apis.requireAuth('dc_profiles'));
