// Read-only aggregates: never expose private support dates, quest answers or admin notes.
routerAdd('GET', '/api/dc/rankings', e => {
  const auth = e.auth;
  if (!auth || auth.collection().name !== 'dc_profiles' || auth.getString('status') !== 'active') throw new ForbiddenError('Entre na Guilda para ver os rankings.');
  const lib = require(__hooks + '/lib/ranking-period.js');
  const query = e.requestInfo().query || {};
  const key = String(query.key || 'xp');
  if (['xp', 'feitos', 'apoio'].indexOf(key) < 0) throw new BadRequestError('Ranking desconhecido.');
  let range;
  try { range = lib.period(key === 'xp' ? query.mode : 'all', query.start, query.end); } catch (_) { throw new BadRequestError('Escolha um intervalo de datas válido.'); }
  const scores = {};
  const app = e.app;
  const members = app.findRecordsByFilter('dc_profiles', 'status = "active" && role != "pending"', '', 0, 0);
  const eligible = {};
  members.forEach(row => { if (!['apoio','xp'].includes(key) || !row.getBool('is_host')) eligible[row.id] = true; });
  if (key === 'xp') {
    const logs = app.findRecordsByFilter('dc_quest_log', 'created >= {:a} && created < {:b}', '', 0, 0, { a: range.from, b: range.until });
    logs.forEach(row => { const id = row.getString('profile_id'); if (eligible[id]) scores[id] = (scores[id] || 0) + row.getInt('xp'); });
  } else if (key === 'feitos') {
    const awards = app.findRecordsByFilter('dc_member_achievements_public', '', '', 0, 0);
    awards.forEach(row => { const id = row.getString('profile_id'); if (eligible[id]) scores[id] = (scores[id] || 0) + 1; });
  } else {
    members.forEach(row => { if (eligible[row.id]) scores[row.id] = row.getInt('support_months'); });
    /* Historical credit and the accumulated periods are already consolidated on each profile.
    const rows = app.findRecordsByFilter('dc_support_periods', 'start_date <= {:end} && (end_date = "" || end_date >= {:start})', '', 0, 0, { start: range.start, end: range.end });
    const groups = {};
    rows.forEach(row => { const id = row.getString('profile_id'); if (eligible[id]) (groups[id] = groups[id] || []).push({ start_date: row.getString('start_date'), end_date: row.getString('end_date') }); });
    Object.keys(groups).forEach(id => { scores[id] = lib.supportDays(groups[id],range); }); */
  }
  e.response.header().set('Cache-Control','private, no-store');
  return e.json(200, { key, period: range, scores });
}, $apis.requireAuth('dc_profiles'));
