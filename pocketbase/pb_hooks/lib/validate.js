const rules = require(__hooks + '/lib/rules.js');
function isAdmin(auth) { return auth && (auth.isSuperuser() || (auth.getString('role') === 'admin' && auth.getString('status') === 'active')); }
function isTavernMaster(auth) { const id=$os.getenv('TAVERNA_MASTER_ID').trim();return !!auth && (auth.isSuperuser() || (isAdmin(auth) && (auth.getBool('tavern_master') || (!!id && auth.id===id)))); }
function request(e) {
  const record = e.record, name = e.collection.name;
  const original = record.original();
  if (name === 'dc_profiles') {
    if((!e.auth||!e.auth.isSuperuser())&&['portrait_default','support_roster_key'].some(f=>record.getString(f)!==original.getString(f)))throw new BadRequestError('O retrato padrão e a origem do apoio são definidos pela equipe.');
    if ((!e.auth || !e.auth.isSuperuser()) && ['birthday_md','birthday_hidden'].some(f=>record.getString(f)!==original.getString(f))) throw new BadRequestError('Altere seu aniversário na página de aniversários.');
    if (!record.isNew() && e.auth && !e.auth.isSuperuser()) {
      if (original.getBool('account_linked') && original.email() !== record.email()) throw new BadRequestError('O e-mail de uma conta associada não pode ser alterado.');
      if (!isAdmin(e.auth) && original.email() !== record.email() && !original.email().endsWith('@noemail.invalid')) throw new BadRequestError('O e-mail já foi definido.');
      if (!isAdmin(e.auth) && record.getString('contact_email') !== original.getString('contact_email')) throw new BadRequestError('O e-mail de contato só pode ser preenchido na própria ficha.');
      if (e.auth.id === record.id && (record.getString('role') !== original.getString('role') || record.getString('status') !== original.getString('status'))) throw new BadRequestError('Outro administrador deve alterar seu acesso.');
      if (record.getFloat('support_months') !== original.getFloat('support_months') || record.getFloat('xp') !== original.getFloat('xp') || record.getBool('account_linked') !== original.getBool('account_linked')) throw new BadRequestError('Campos calculados não podem ser alterados.');
      if (!isAdmin(e.auth) && record.getInt('support_months_prior') !== original.getInt('support_months_prior')) throw new BadRequestError('Só um administrador pode alterar o tempo anterior de apoio.');
      if (!isAdmin(e.auth) && record.getBool('is_host') !== original.getBool('is_host')) throw new BadRequestError('Só um administrador pode alterar a insígnia da bancada.');
    }
    if ((!e.auth || !e.auth.isSuperuser()) && record.getBool('tavern_master') !== original.getBool('tavern_master')) throw new BadRequestError('A autorização de personagens só pode ser alterada pelo operador do banco.');
    if (!isTavernMaster(e.auth) && record.getString('tavern_character') !== original.getString('tavern_character')) throw new BadRequestError('Só o Mestre pode vincular personagens.');
    record.set('emailVisibility', false);
    if (record.getInt('support_months_prior') < 0 || record.getInt('support_months_prior') > 1200) throw new BadRequestError('O tempo anterior de apoio deve ser de 0 a 1200 meses.');
    const abilities = rules.validAbilities(record.getString('abilities'));
    if (abilities === null) throw new BadRequestError('Confira as habilidades: nome até 40 caracteres e a especial precisa de uma limitação.');
    record.set('abilities', abilities);
    if (!record.isNew() && original.getBool('sheet_sealed') && !isAdmin(e.auth) && (record.getInt('attribute') !== original.getInt('attribute') || JSON.stringify(rules.validAbilities(original.getString('abilities'))) !== JSON.stringify(abilities))) throw new BadRequestError('A ficha foi selada pelo Mestre: atributo e habilidades só mudam com a equipe.');
  }
  const imageFields = { dc_profiles: 'avatar_url', dc_achievements: 'image_url', dc_films: 'poster_url', dc_entries: 'photo_url' };
  const image = imageFields[name] && record.getString(imageFields[name]);
  if (image && !(/^https:\/\/[^\s]+$/.test(image) || /^\/[^/\\]/.test(image))) throw new BadRequestError('Use uma URL HTTPS ou imagem local.');
  if(name==='dc_achievements'){const badge=record.getString('badge_image_url');if(badge&&!(/^https:\/\/[^\s]+$/.test(badge)||/^\/[^/\\]/.test(badge)))throw new BadRequestError('Use uma URL HTTPS ou imagem local.');}
  const dates = { dc_support_periods: ['start_date', 'end_date'], dc_profile_achievements: ['awarded_at'], dc_film_sessions: ['watch_deadline', 'discussion_date'] }[name];
  if (dates) for (const field of dates) { const value = record.getString(field); if (value && !rules.validDate(value)) throw new BadRequestError('Data inválida.'); }
  if (name === 'dc_support_periods' && record.getString('end_date') && record.getString('end_date') < record.getString('start_date')) throw new BadRequestError('O fim deve ser igual ou posterior ao início.');
  if (name === 'dc_film_reviews') {
    if (!record.isNew() && ['profile_id','film_id'].some(field=>record.getString(field)!==original.getString(field))) throw new BadRequestError('O autor e o filme de uma avaliação não podem ser alterados.');
    if (record.getFloat('rating_original_five') !== original.getFloat('rating_original_five')) throw new BadRequestError('A nota original é preservada automaticamente.');
    if (!rules.validRating(record.getFloat('rating'))) throw new BadRequestError('A nota deve estar entre 0 e 10, em passos de 0,5.');
  }
  if (name === 'dc_entries') {
    if (record.getString('name').trim().length < 2) throw new BadRequestError('O nome precisa ter entre 2 e 42 caracteres.');
    const games = JSON.parse(record.getString('games'));
    if (!Array.isArray(games) || games.length !== 5) throw new BadRequestError('Escolha exatamente 5 jogos.');
    const seen = {};
    for (const game of games) {
      if (!game || typeof game.id !== 'string' || !game.id.trim() || typeof game.name !== 'string' || !game.name.trim() || game.name.length > 120) throw new BadRequestError('Um dos jogos está incompleto.');
      const key = game.name.trim().toLowerCase();
      if (seen[key]) throw new BadRequestError('Não repita o mesmo jogo na lista.');
      seen[key] = true;
    }
    if (!record.isNew() && ['owner', 'legacy_id', 'legacy_created_at'].some(field => record.getString(field) !== original.getString(field)) && e.auth && !e.auth.isSuperuser()) throw new BadRequestError('O autor e os dados de origem da lista não podem ser alterados.');
  }
}
function refreshSupport(app, profileId) {
  if (!profileId) return;
  const periods = app.findRecordsByFilter('dc_support_periods', 'profile_id = {:id}', '', 0, 0, { id: profileId }).map(record => ({ start_date: record.getString('start_date'), end_date: record.getString('end_date') || null }));
  const profile = app.findRecordById('dc_profiles', profileId);
  const months = rules.supportMonths(periods) + profile.getInt('support_months_prior');
  if (profile.getFloat('support_months') !== months) { profile.set('support_months', months); app.save(profile); }
}
function audit(e, action) {
  if (!isAdmin(e.auth) || e.auth.isSuperuser()) return;
  const audit = new Record(e.app.findCollectionByNameOrId('dc_admin_audit_log'));
  audit.set('admin_user_id', e.auth.id); audit.set('action', action); audit.set('target_type', e.collection.name); audit.set('target_id', e.record.id);
  audit.set('details', {}); e.app.save(audit);
}
module.exports = { request, audit, refreshSupport };
