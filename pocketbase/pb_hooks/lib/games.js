// Daily games of the quest board. Everything that decides a result runs here, in the hooks: pages only
// get the public view of a play, and XP is paid once per game and day (dc_quest_log "<game>@<day>").
//
// Each game module exports: key, xp (most a day can pay), puzzle(day, ctx), start(puzzle, ctx),
// move(state, move, ctx) → what just happened, result(state) → { finished, score, total, xp }, view(state, ctx).
// A play keeps its own copy of the day's puzzle, so later changes to the content never alter it.
const common = require(__hooks + '/lib/games/common.js');
const GAMES = {
  palavra: require(__hooks + '/lib/games/palavra.js'),
  desafio: require(__hooks + '/lib/games/desafio.js'),
  trivia: require(__hooks + '/lib/games/trivia.js'),
  'quem-disse': require(__hooks + '/lib/games/quem-disse.js'),
};
const findGame = key => (Object.prototype.hasOwnProperty.call(GAMES, key) ? GAMES[key] : null);

// Loads (and, given a move, plays) the member's game of the day; a finished play pays its XP once.
function handle(e, move) {
  const lib = module.exports;
  const auth = e.auth;
  if (!auth || auth.collection().name !== 'dc_profiles' || auth.getString('status') !== 'active' || auth.getString('role') === 'pending') throw new ForbiddenError('Os jogos abrem quando a equipe aprovar sua conta.');
  const game = lib.findGame(e.request.pathValue('game'));
  if (!game) throw new NotFoundError('Jogo não encontrado.');
  const quests = require(__hooks + '/lib/quests.js');
  if (!quests.playable(quests.findQuest(game.key))) throw new ForbiddenError('Em breve.');
  const day = lib.today();
  const ctx = { app: e.app, auth };
  let play = null;
  try { play = e.app.findFirstRecordByFilter('dc_game_plays', 'profile_id = {:p} && game = {:g} && day = {:d}', { p: auth.id, g: game.key, d: day }); } catch (_) {}

  let state, last = null;
  try {
    state = play ? JSON.parse(play.getString('state')) : game.start(game.puzzle(day, ctx), ctx);
    if (move !== undefined) {
      if (play && play.getBool('finished')) throw Object.assign(new Error('Você já jogou hoje. Volte amanhã!'), { game: true });
      last = game.move(state, move, ctx);
    }
  } catch (error) {
    if (error && error.game) throw new BadRequestError(error.message);
    throw error;
  }
  const result = game.result(state);

  if (move !== undefined) {
    e.app.runInTransaction(app => {
      const record = play || new Record(app.findCollectionByNameOrId('dc_game_plays'));
      if (!play) { record.set('profile_id', auth.id); record.set('game', game.key); record.set('day', day); }
      record.set('state', state); record.set('finished', result.finished); record.set('xp', result.xp);
      app.save(record);
      if (!result.finished) return;
      // The day's XP goes to the quest log, which the unique index keeps to one entry per game and day.
      const log = new Record(app.findCollectionByNameOrId('dc_quest_log'));
      log.set('profile_id', auth.id); log.set('quest', game.key + '@' + day);
      log.set('xp', result.xp); log.set('score', result.score); log.set('total', result.total); log.set('answers', []);
      app.save(log);
      const total = app.findRecordsByFilter('dc_quest_log', 'profile_id = {:p}', '', 0, 0, { p: auth.id }).reduce((sum, item) => sum + item.getInt('xp'), 0);
      const profile = app.findRecordById('dc_profiles', auth.id);
      profile.set('xp', total);
      app.save(profile);
    });
  }
  return e.json(200, { game: game.key, day, view: game.view(state, ctx), finished: result.finished, score: result.score, total: result.total, xp: result.xp, last });
}

module.exports = { GAMES, findGame, today: common.today, dayNumber: common.dayNumber, episodes: common.episodes, handle };
