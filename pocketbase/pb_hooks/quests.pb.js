// Quest board: the only way XP is granted. Called by the Astro server with the member's own token.
routerAdd('POST', '/api/dc/quests/{key}', e => {
  const lib = require(__hooks + '/lib/quests.js');
  const auth = e.auth;
  if (!auth || auth.collection().name !== 'dc_profiles' || auth.getString('status') !== 'active' || auth.getString('role') === 'pending') throw new ForbiddenError('As quests abrem quando a equipe aprovar sua conta.');
  const quest = lib.findQuest(e.request.pathValue('key'));
  if (!lib.playable(quest)) throw new NotFoundError('Quest não encontrada.');
  // Daily games pay through /api/dc/games, once a day.
  if (quest.kind === 'photo') throw new BadRequestError('Esta missão exige o envio da foto.');
  if (quest.kind === 'film') throw new BadRequestError('Esta missão se cumpre avaliando um filme.');
  if (quest.kind === 'game') throw new BadRequestError('Esta quest se cumpre jogando.');
  let done = null;
  try { done = e.app.findFirstRecordByFilter('dc_quest_log', 'profile_id = {:p} && quest = {:q}', { p: auth.id, q: quest.key }); } catch (_) {}
  if (done) return e.json(200, { already: true, xp: done.getInt('xp'), score: done.getInt('score'), total: done.getInt('total') });

  let result;
  if (quest.kind === 'quiz') {
    const graded = lib.gradeQuiz(quest, (e.requestInfo().body || {}).answers);
    result = { xp: graded.xp, score: graded.score, total: graded.total, answers: graded.picks };
  } else {
    const ready = quest.task === 'sheet'
      ? ['character_name', 'species', 'class_name'].every(field => auth.getString(field).trim() !== '')
      : (() => { try { return !!e.app.findFirstRecordByFilter('dc_entries', 'owner = {:p}', { p: auth.id }); } catch (_) { return false; } })();
    if (!ready) throw new BadRequestError('Esta quest ainda não foi cumprida.');
    result = { xp: quest.xp, score: 1, total: 1, answers: [] };
  }

  e.app.runInTransaction(app => {
    const log = new Record(app.findCollectionByNameOrId('dc_quest_log'));
    log.set('profile_id', auth.id); log.set('quest', quest.key);
    log.set('xp', result.xp); log.set('score', result.score); log.set('total', result.total); log.set('answers', result.answers);
    app.save(log);
    const total = app.findRecordsByFilter('dc_quest_log', 'profile_id = {:p}', '', 0, 0, { p: auth.id }).reduce((sum, record) => sum + record.getInt('xp'), 0);
    const profile = app.findRecordById('dc_profiles', auth.id);
    profile.set('xp', total);
    app.save(profile);
  });
  return e.json(200, { already: false, xp: result.xp, score: result.score, total: result.total });
}, $apis.requireAuth('dc_profiles'));
