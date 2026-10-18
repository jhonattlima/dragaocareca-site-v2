// The Filmão in the Guild: the poster shelf and each film's room (details, verdicts and the conversation).
//
// The conversation runs on the film's own clock. Every message is pinned to a point of the film:
//   antes   — before watching: expectations, no spoilers;
//   durante — at a minute of the film;
//   depois  — after the credits: the ending, anything goes.
// Each member says how far they have watched, and the page keeps what lies past that point covered. So people
// who watch on different days still talk about the same scene, and nobody gets the ending early.
const tmdb = require(__hooks + '/lib/filmao/tmdb.js');

const PHASES = ['antes', 'durante', 'depois'];
const REACTIONS = ['🍿', '😂', '😭', '🤯', '🐉'];
const MAX_BODY = 600;
const GAP_MS = 4000; // least time between two messages of the same member
const DAY_LIMIT = 300; // messages a member can send in a day, across all films
const ALL = 'id != ""';

function fail(status, message) {
  if (status === 404) throw new NotFoundError(message);
  if (status === 403) throw new ForbiddenError(message);
  throw new BadRequestError(message);
}

// Anyone signed in can read; pending accounts wait for approval to talk.
function viewer(e) {
  const auth = e.auth;
  if (!auth || auth.collection().name !== 'dc_profiles' || auth.getString('status') !== 'active') fail(403, 'Entre na Guilda para ver o Filmão.');
  const role = auth.getString('role');
  return { auth, id: auth.id, role, canTalk: role !== 'pending', isAdmin: role === 'admin', isGuilder: role === 'guilder' || role === 'admin' };
}

const safeUrl = value => (/^https:\/\/[^\s"'<>]+$/.test(value || '') || /^\/(?!\/)[^\s"'<>\\]*$/.test(value || '') ? value : '');
const media = (collection, id, file) => '/api/media/' + collection + '/' + id + '/' + encodeURIComponent(file);
const today = now => new Date((now || Date.now()) - 3 * 3600000).toISOString().slice(0, 10);

function person(app, id, cache) {
  if (!id) return null;
  if (cache[id] !== undefined) return cache[id];
  let record = null;
  try { record = app.findRecordById('dc_profiles', id); } catch (_) {}
  if (!record || record.getString('status') !== 'active') return (cache[id] = null);
  const avatar = record.getString('avatar');
  return (cache[id] = {
    name: record.getString('display_name'),
    character: record.getString('character_name'),
    avatar: avatar ? media('dc_profiles', id, avatar) : safeUrl(record.getString('avatar_url')),
    emblem: record.getString('emblem'),
    role: record.getString('role'),
  });
}

function sessionOf(app, filmId) {
  try { return app.findFirstRecordByFilter('dc_film_sessions', 'film_id = {:f}', { f: filmId }); } catch (_) { return null; }
}

// What a film card or page shows, with the team's own data first and TMDB filling the gaps.
function card(app, film, session) {
  const meta = tmdb.metaOf(film);
  const poster = film.getString('poster');
  const status = session ? session.getString('status') : 'proximo';
  return {
    id: film.id, slug: film.getString('slug'), title: film.getString('title'), year: film.getInt('year'),
    poster: poster ? media('dc_films', film.id, poster) : safeUrl(film.getString('poster_url')) || meta.poster || '',
    backdrop: meta.backdrop || '',
    synopsis: film.getString('synopsis') || meta.overview || '',
    tagline: meta.tagline || '',
    runtime: film.getInt('runtime') || meta.runtime || 0,
    genres: meta.genres || [], director: meta.director || [], cast: meta.cast || [],
    status,
    deadline: session ? session.getString('watch_deadline') : '',
    discussion: session ? session.getString('discussion_date') : '',
    since: session ? session.getString('created') : film.getString('created'),
    pickedBy: session ? session.getString('selected_by') : '',
    pitch: session ? session.getString('pitch') : '',
    watch: meta.fetched ? { link: meta.link || '', providers: meta.providers || {} } : null,
  };
}

// The Guild's ratings (dc_reviews_public only keeps active Guilders and admins), by film.
function ratings(app, filmId) {
  const rows = app.findRecordsByFilter('dc_reviews_public', filmId ? 'film_id = {:f}' : ALL, '-updated_at', 0, 0, filmId ? { f: filmId } : {});
  const byFilm = {};
  rows.forEach(row => { (byFilm[row.getString('film_id')] = byFilm[row.getString('film_id')] || []).push(row); });
  return byFilm;
}
const average = rows => (rows.length ? Math.round((rows.reduce((sum, row) => sum + row.getFloat('rating'), 0) / rows.length) * 10) / 10 : null);

function watcher(app, filmId, profileId) {
  try { return app.findFirstRecordByFilter('dc_film_watchers', 'film_id = {:f} && profile_id = {:p}', { f: filmId, p: profileId }); } catch (_) { return null; }
}

// ——— The shelf ———————————————————————————————————————————————————————————————————————————————————————————

function shelf(e) {
  const me = viewer(e);
  const app = e.app;
  const now = Date.now();
  const films = app.findRecordsByFilter('dc_films', ALL, '-created', 300, 0);
  // At most two TMDB lookups per visit, so a long catalog fills in over a few visits instead of one slow page.
  films.filter(film => tmdb.stale(film, now)).slice(0, 2).forEach(film => tmdb.refresh(app, film, now));
  const sessions = {};
  app.findRecordsByFilter('dc_film_sessions', ALL, '', 0, 0).forEach(row => { sessions[row.getString('film_id')] = row; });
  const scores = ratings(app, '');
  const talk = {};
  app.findRecordsByFilter('dc_film_talk', 'removed = false', '', 0, 0).forEach(row => { (talk[row.getString('film_id')] = talk[row.getString('film_id')] || []).push(row); });
  const mine = {};
  app.findRecordsByFilter('dc_film_watchers', 'profile_id = {:p}', '', 0, 0, { p: me.id }).forEach(row => { mine[row.getString('film_id')] = row; });
  const cache = {};
  const list = films.map(film => {
    const session = sessions[film.id] || null;
    const item = card(app, film, session);
    const rows = scores[film.id] || [];
    const messages = talk[film.id] || [];
    const seen = mine[film.id];
    const since = seen ? seen.getString('seen') : '';
    item.picker = person(app, item.pickedBy, cache);
    item.average = average(rows);
    item.ratings = rows.length;
    item.talk = messages.length;
    item.fresh = since ? messages.filter(row => row.getString('profile_id') !== me.id && row.getString('created') > since).length : 0;
    item.me = seen ? { minute: seen.getInt('minute'), finished: seen.getBool('finished'), visited: !!since } : null;
    item.rated = rows.some(row => row.getString('profile_id') === me.id);
    return item;
  });
  return e.json(200, { films: list, tmdb: tmdb.enabled() });
}

// ——— A film's room ———————————————————————————————————————————————————————————————————————————————————————

function findFilm(app, slug) {
  try { return app.findFirstRecordByFilter('dc_films', 'slug = {:s}', { s: String(slug || '') }); } catch (_) { return fail(404, 'Este filme não está no cineclube.'); }
}

// Before the session opens, only expectations; once it is open (or over) the whole film is up for talk.
const phasesOpen = status => ({ antes: true, durante: status !== 'proximo', depois: status !== 'proximo' });
const canRate = (me, session, now) => me.isGuilder && !!session && session.getString('status') === 'em_andamento' && session.getString('watch_deadline') >= today(now);

function room(app, me, film, options) {
  const now = Date.now();
  const session = sessionOf(app, film.id);
  const talkRows = app.findRecordsByFilter('dc_film_talk', 'film_id = {:f}', 'created', 0, 0, { f: film.id });
  const reviewRows = ratings(app, film.id)[film.id] || [];
  const stamp = rows => rows.reduce((max, row) => (row.getString('updated') > max ? row.getString('updated') : max), '');
  const version = [talkRows.length, stamp(talkRows), reviewRows.length, reviewRows.reduce((max, row) => (row.getString('updated_at') > max ? row.getString('updated_at') : max), '')].join('|');
  if (options.version && options.version === version) return { version, same: true };

  const mine = watcher(app, film.id, me.id);

  const cache = {};
  const item = card(app, film, session);
  item.picker = person(app, item.pickedBy, cache);
  const replies = {};
  talkRows.forEach(row => { if (row.getString('reply_to')) replies[row.getString('reply_to')] = true; });
  const messages = [];
  talkRows.forEach(row => {
    const by = row.getString('profile_id');
    if (!person(app, by, cache)) return; // blocked or gone: their messages leave with them
    const removed = row.getBool('removed');
    if (removed && !replies[row.id]) return; // a removed message stays only as a placeholder its replies hang on
    let reacted = {};
    try { reacted = JSON.parse(row.getString('reactions') || '{}') || {}; } catch (_) {}
    const counts = {}, picked = [];
    REACTIONS.forEach(emoji => { const list = reacted[emoji] || []; if (list.length) counts[emoji] = list.length; if (list.indexOf(me.id) >= 0) picked.push(emoji); });
    messages.push({
      id: row.id, by, body: removed ? '' : row.getString('body'), removed,
      phase: row.getString('phase'), moment: row.getInt('moment'), reply: row.getString('reply_to') || '',
      guilder: row.getBool('as_guilder'), reactions: counts, picked, at: row.getString('created'),
    });
  });
  const verdicts = [];
  reviewRows.forEach(row => {
    const by = row.getString('profile_id');
    if (!person(app, by, cache)) return;
    verdicts.push({ by, rating: row.getFloat('rating'), comment: row.getString('comment'), at: row.getString('updated_at') });
  });
  person(app, me.id, cache);
  item.people = cache;
  item.average = average(reviewRows);
  item.ratings = reviewRows.length;
  return {
    version, film: item, messages, verdicts, reactions: REACTIONS, open: phasesOpen(item.status),
    me: {
      id: me.id, canTalk: me.canTalk, canRate: canRate(me, session, now), isAdmin: me.isAdmin,
      minute: mine ? mine.getInt('minute') : 0, finished: mine ? mine.getBool('finished') : false,
      seen: mine ? mine.getString('seen') : '',
    },
  };
}

function load(e) {
  const me = viewer(e);
  const film = findFilm(e.app, e.request.pathValue('slug'));
  const query = e.requestInfo().query || {};
  const app = e.app;
  if (query.visit && tmdb.stale(film, Date.now())) tmdb.refresh(app, film, Date.now());
  return e.json(200, room(app, me, film, { version: String(query.v || '') }));
}

// Moves the member's bookmark forward (or wherever they set it) and returns their watcher record.
function bookmark(app, film, me, minute, finished) {
  const record = watcher(app, film.id, me.id) || new Record(app.findCollectionByNameOrId('dc_film_watchers'));
  if (!record.getString('film_id')) { record.set('film_id', film.id); record.set('profile_id', me.id); }
  if (minute !== undefined) record.set('minute', minute);
  if (finished !== undefined) record.set('finished', finished);
  app.save(record);
  return record;
}

function act(e) {
  const me = viewer(e);
  const app = e.app;
  const film = findFilm(app, e.request.pathValue('slug'));
  const body = e.requestInfo().body || {};
  const session = sessionOf(app, film.id);
  const status = session ? session.getString('status') : 'proximo';
  const runtime = film.getInt('runtime') || tmdb.metaOf(film).runtime || 0;
  const clampMinute = value => { const n = Math.round(Number(value)); if (!isFinite(n) || n < 0) return 0; return Math.min(n, runtime || 600, 600); };
  const action = String(body.action || '');

  if (action === 'seen') {
    // Sent by the page once it is really open (not on a prefetch): what came before now is no longer new.
    const record = watcher(app, film.id, me.id) || new Record(app.findCollectionByNameOrId('dc_film_watchers'));
    if (!record.getString('film_id')) { record.set('film_id', film.id); record.set('profile_id', me.id); record.set('minute', 0); }
    record.set('seen', new Date().toISOString().replace('T', ' '));
    app.save(record);
  } else if (action === 'progress') {
    bookmark(app, film, me, body.minute === undefined ? undefined : clampMinute(body.minute), body.finished === undefined ? undefined : !!body.finished);
  } else if (action === 'say') {
    if (!me.canTalk) fail(403, 'Sua conta ainda está aguardando aprovação para entrar na conversa.');
    const text = String(body.body || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (!text) fail(400, 'Escreva alguma coisa antes de enviar.');
    if (text.length > MAX_BODY) fail(400, 'A mensagem passou de ' + MAX_BODY + ' caracteres. Divida em duas?');
    let phase = PHASES.indexOf(body.phase) >= 0 ? body.phase : 'antes';
    let moment = phase === 'durante' ? clampMinute(body.moment) : 0;
    let parent = null;
    if (body.reply_to) {
      try { parent = app.findRecordById('dc_film_talk', String(body.reply_to)); } catch (_) {}
      if (!parent || parent.getString('film_id') !== film.id || parent.getBool('removed')) fail(400, 'A mensagem que você quer responder não está mais aqui.');
      // A reply is at least as far into the film as what it answers.
      const rank = PHASES.indexOf(parent.getString('phase'));
      if (rank > PHASES.indexOf(phase)) { phase = parent.getString('phase'); moment = parent.getInt('moment'); }
      else if (phase === 'durante' && parent.getString('phase') === 'durante') moment = Math.max(moment, parent.getInt('moment'));
    }
    if (!phasesOpen(status)[phase]) fail(400, 'A sessão ainda não abriu. Por enquanto, só expectativas sem spoiler.');
    const recent = app.findRecordsByFilter('dc_film_talk', 'profile_id = {:p} && created >= {:t}', '-created', DAY_LIMIT + 1, 0,
      { p: me.id, t: new Date(Date.now() - 86400000).toISOString().replace('T', ' ') });
    if (recent.length && Date.now() - Date.parse(recent[0].getString('created').replace(' ', 'T')) < GAP_MS) fail(400, 'Calma, bardo! Espere um instante entre uma mensagem e outra.');
    if (recent.length >= DAY_LIMIT) fail(400, 'Você já falou bastante hoje. A taverna agradece, e amanhã tem mais.');
    const record = new Record(app.findCollectionByNameOrId('dc_film_talk'));
    record.set('film_id', film.id); record.set('profile_id', me.id); record.set('body', text);
    record.set('phase', phase); record.set('moment', moment); record.set('as_guilder', me.isGuilder);
    record.set('reactions', {}); record.set('removed', false);
    if (parent) record.set('reply_to', parent.id);
    app.save(record);
    // Talking about a scene means having seen it: the bookmark follows.
    const mark = watcher(app, film.id, me.id);
    if (phase === 'depois' && !(mark && mark.getBool('finished'))) bookmark(app, film, me, undefined, true);
    else if (phase === 'durante' && !(mark && (mark.getBool('finished') || mark.getInt('minute') >= moment))) bookmark(app, film, me, moment, undefined);
  } else if (action === 'react') {
    if (!me.canTalk) fail(403, 'Sua conta ainda está aguardando aprovação para entrar na conversa.');
    const emoji = String(body.emoji || '');
    if (REACTIONS.indexOf(emoji) < 0) fail(400, 'Reação desconhecida.');
    let record = null;
    try { record = app.findRecordById('dc_film_talk', String(body.id || '')); } catch (_) {}
    if (!record || record.getString('film_id') !== film.id || record.getBool('removed')) fail(404, 'Essa mensagem não está mais aqui.');
    let reacted = {};
    try { reacted = JSON.parse(record.getString('reactions') || '{}') || {}; } catch (_) {}
    const list = (reacted[emoji] || []).filter(id => id !== me.id);
    if (list.length === (reacted[emoji] || []).length) list.push(me.id);
    if (list.length) reacted[emoji] = list; else delete reacted[emoji];
    record.set('reactions', reacted);
    app.save(record);
  } else if (action === 'remove') {
    let record = null;
    try { record = app.findRecordById('dc_film_talk', String(body.id || '')); } catch (_) {}
    if (!record || record.getString('film_id') !== film.id) fail(404, 'Essa mensagem não está mais aqui.');
    if (record.getString('profile_id') !== me.id && !me.isAdmin) fail(403, 'Só quem escreveu (ou a administração) pode apagar.');
    record.set('removed', true);
    app.save(record);
  } else {
    fail(400, 'Ação desconhecida.');
  }
  return e.json(200, room(app, me, film, {}));
}

module.exports = { PHASES, REACTIONS, shelf, load, act, room, phasesOpen };
