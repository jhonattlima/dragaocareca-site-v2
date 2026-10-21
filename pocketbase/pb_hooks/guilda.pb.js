onRecordAuthWithOAuth2Request(e => {
  if (e.providerName !== 'google' || !e.oAuth2User || !e.oAuth2User.email) throw new ForbiddenError('Use uma conta Google com e-mail confirmado.');
  // Never allow OAuth createData to choose a role, status or invitation identity.
  e.createData = { display_name: String(e.oAuth2User.name || 'Novo aventureiro').slice(0, 80), slug: 'membro-' + $security.randomString(15).toLowerCase(), role: 'pending', status: 'active', account_linked: true };
  if (e.record) {
    if (e.record.getString('status') !== 'active') throw new ForbiddenError('Conta bloqueada.');
    e.record.set('account_linked', true);
    e.app.save(e.record);
  }
  e.next();
}, 'dc_profiles');

onRecordAuthRequest(e => {
  if (e.record.getString('status') !== 'active') throw new ForbiddenError('Conta bloqueada.');
  e.next();
}, 'dc_profiles');

routerAdd('POST', '/api/dc/profile/contact-email', e => {
  if (e.auth.getString('status') !== 'active' || e.auth.getBool('account_linked') || !e.auth.email().endsWith('@noemail.invalid') || e.auth.getString('contact_email')) throw new ForbiddenError('O e-mail de contato deste cadastro já foi definido.');
  const email = String((e.requestInfo().body || {}).email || '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith('@noemail.invalid')) throw new BadRequestError('E-mail inválido.');
  const record = e.app.findRecordById('dc_profiles', e.auth.id);
  record.set('contact_email', email);
  e.app.save(record);
  return e.json(200, { ok: true });
}, $apis.requireAuth('dc_profiles'));

routerAdd('GET', '/api/dc/admin/email-status', e => {
  if (e.auth.getString('role') !== 'admin' || e.auth.getString('status') !== 'active') throw new ForbiddenError('Acesso exclusivo da administração.');
  const values = {};
  for (const record of e.app.findAllRecords('dc_profiles')) values[record.id] = !!record.getString('contact_email') || (!!record.email() && !record.email().endsWith('@noemail.invalid'));
  return e.json(200, { values });
}, $apis.requireAuth('dc_profiles'));

onRecordCreateRequest(e => {
  if (e.collection.name === 'dc_profiles') {
    e.record.set('emailVisibility', false);
    e.record.set('support_months', 0);
    e.record.set('xp', 0);
    e.record.set('account_linked', e.requestInfo().context === 'oauth2');
  }
  require(__hooks + '/lib/validate.js').request(e);
  e.next();
  require(__hooks + '/lib/validate.js').audit(e, 'CREATE');
}, 'dc_profiles', 'dc_support_periods', 'dc_achievements', 'dc_profile_achievements', 'dc_films', 'dc_film_sessions', 'dc_film_reviews', 'dc_entries');

onRecordUpdateRequest(e => {
  const previousProfile = e.collection.name === 'dc_support_periods' ? e.record.original().getString('profile_id') : '';
  require(__hooks + '/lib/validate.js').request(e);
  e.next();
  if (previousProfile && previousProfile !== e.record.getString('profile_id')) require(__hooks + '/lib/validate.js').refreshSupport(e.app, previousProfile);
  require(__hooks + '/lib/validate.js').audit(e, 'UPDATE');
}, 'dc_profiles', 'dc_support_periods', 'dc_achievements', 'dc_profile_achievements', 'dc_films', 'dc_film_sessions', 'dc_film_reviews', 'dc_entries');

onRecordAfterUpdateSuccess(e => {
  e.next();
  if (e.record.getInt('support_months_prior') !== e.record.original().getInt('support_months_prior')) require(__hooks + '/lib/validate.js').refreshSupport(e.app, e.record.id);
}, 'dc_profiles');
onRecordAfterCreateSuccess(e => {
  e.next();
  if (e.record.getInt('support_months_prior')) require(__hooks + '/lib/validate.js').refreshSupport(e.app, e.record.id);
}, 'dc_profiles');

onRecordDeleteRequest(e => {
  e.next();
  require(__hooks + '/lib/validate.js').audit(e, 'DELETE');
}, 'dc_support_periods', 'dc_achievements', 'dc_profile_achievements', 'dc_films', 'dc_film_sessions', 'dc_film_reviews', 'dc_entries');

onRecordAfterCreateSuccess(e => { e.next(); require(__hooks + '/lib/validate.js').refreshSupport(e.app, e.record.getString('profile_id')); }, 'dc_support_periods');
onRecordAfterUpdateSuccess(e => {
  e.next(); const helper = require(__hooks + '/lib/validate.js');
  helper.refreshSupport(e.app, e.record.getString('profile_id'));
  const previous = e.record.original().getString('profile_id');
  if (previous && previous !== e.record.getString('profile_id')) helper.refreshSupport(e.app, previous);
}, 'dc_support_periods');
onRecordAfterDeleteSuccess(e => { e.next(); require(__hooks + '/lib/validate.js').refreshSupport(e.app, e.record.getString('profile_id')); }, 'dc_support_periods');

cronAdd('guilda_support_months', '5 0 * * *', () => {
  const helper = require(__hooks + '/lib/validate.js');
  for (const record of $app.findAllRecords('dc_profiles')) helper.refreshSupport($app, record.id);
});
