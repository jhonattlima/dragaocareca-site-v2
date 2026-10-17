migrate(app => {
  const admin = '@request.auth.id != "" && @request.auth.role = "admin" && @request.auth.status = "active"';
  const member = '@request.auth.id != "" && @request.auth.status = "active" && @request.auth.role != "pending"';
  const reviewer = '@request.auth.id != "" && @request.auth.status = "active" && (@request.auth.role = "guilder" || @request.auth.role = "admin")';
  const text = (name, max, required, pattern) => ({ name, type: 'text', max, required: !!required, ...(pattern ? { pattern } : {}) });
  const relation = (name, collection, required) => ({ name, type: 'relation', collectionId: collection.id, maxSelect: 1, required: !!required });
  const image = name => ({ name, type: 'file', maxSelect: 1, maxSize: 2097152, mimeTypes: ['image/jpeg', 'image/png', 'image/webp'], protected: false, thumbs: ['256x256', '400x400'] });
  const timestamps = [{ name: 'created', type: 'autodate', onCreate: true }, { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }];
  const save = options => { const collection = new Collection(options); app.save(collection); return collection; };
  const profiles = save({
    name: 'dc_profiles', type: 'auth', listRule: `id = @request.auth.id || (${admin})`, viewRule: `id = @request.auth.id || (${admin})`,
    createRule: `(${admin}) || @request.context = "oauth2"`, deleteRule: null, manageRule: null,
    updateRule: `(${admin}) || (id = @request.auth.id && @request.auth.status = "active" && @request.body.role:changed = false && @request.body.status:changed = false && @request.body.email:changed = false && @request.body.verified:changed = false && @request.body.emailVisibility:changed = false && @request.body.support_months:changed = false && @request.body.account_linked:changed = false)`,
    authRule: 'status = "active"', passwordAuth: { enabled: false }, oauth2: { enabled: true, providers: [] },
    authToken: { duration: 86400 },
    fields: [text('display_name', 80, true), text('slug', 80, true, '^[a-z0-9][a-z0-9-]{1,79}$'), text('character_name', 80), text('bio', 600),
      image('avatar'), text('avatar_url', 1000), { name: 'role', type: 'select', maxSelect: 1, required: true, values: ['pending', 'teleouvinte', 'guilder', 'admin'] },
      { name: 'status', type: 'select', maxSelect: 1, required: true, values: ['active', 'blocked'] }, { name: 'support_months', type: 'number', min: 0, onlyInt: true }, { name: 'account_linked', type: 'bool' }, ...timestamps],
    indexes: ['CREATE UNIQUE INDEX idx_dc_profile_slug ON dc_profiles (slug)', 'CREATE UNIQUE INDEX idx_dc_profile_email ON dc_profiles (LOWER(email))'],
  });
  save({ name: 'dc_support_periods', type: 'base', listRule: `profile_id = @request.auth.id || (${admin})`, viewRule: `profile_id = @request.auth.id || (${admin})`, createRule: admin, updateRule: admin, deleteRule: admin,
    fields: [relation('profile_id', profiles, true), text('start_date', 10, true), text('end_date', 10), text('notes', 600), ...timestamps] });
  const achievements = save({ name: 'dc_achievements', type: 'base', listRule: admin, viewRule: admin, createRule: admin, updateRule: admin, deleteRule: admin,
    fields: [text('name', 100, true), text('description', 600), image('image'), text('image_url', 1000), text('category', 80), { name: 'rarity', type: 'select', required: true, maxSelect: 1, values: ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário'] }, { name: 'active', type: 'bool' }, ...timestamps] });
  save({ name: 'dc_profile_achievements', type: 'base', listRule: `profile_id = @request.auth.id || (${admin})`, viewRule: `profile_id = @request.auth.id || (${admin})`, createRule: admin, updateRule: admin, deleteRule: admin,
    fields: [relation('profile_id', profiles, true), relation('achievement_id', achievements, true), text('awarded_at', 10, true), relation('awarded_by', profiles, false), text('notes', 600), ...timestamps],
    indexes: ['CREATE UNIQUE INDEX idx_dc_award ON dc_profile_achievements (profile_id, achievement_id)'] });
  const films = save({ name: 'dc_films', type: 'base', listRule: '', viewRule: '', createRule: admin, updateRule: admin, deleteRule: admin,
    fields: [text('slug', 100, true, '^[a-z0-9][a-z0-9-]{1,99}$'), text('title', 150, true), { name: 'year', type: 'number', required: true, min: 1888, max: 2200, onlyInt: true }, text('synopsis', 2000), image('poster'), text('poster_url', 1000), ...timestamps],
    indexes: ['CREATE UNIQUE INDEX idx_dc_film_slug ON dc_films (slug)'] });
  save({ name: 'dc_film_sessions', type: 'base', listRule: '', viewRule: '', createRule: admin, updateRule: admin, deleteRule: admin,
    fields: [relation('film_id', films, true), relation('selected_by', profiles, false), text('watch_deadline', 10, true), text('discussion_date', 10), { name: 'status', type: 'select', maxSelect: 1, required: true, values: ['proximo', 'em_andamento', 'encerrado'] }, ...timestamps],
    indexes: ['CREATE UNIQUE INDEX idx_dc_session_film ON dc_film_sessions (film_id)'] });
  save({ name: 'dc_film_reviews', type: 'base', listRule: `profile_id = @request.auth.id || (${admin})`, viewRule: `profile_id = @request.auth.id || (${admin})`,
    createRule: `(${reviewer}) && profile_id = @request.auth.id`, updateRule: `(${reviewer}) && profile_id = @request.auth.id && @request.body.profile_id:changed = false && @request.body.film_id:changed = false`, deleteRule: admin,
    fields: [relation('film_id', films, true), relation('profile_id', profiles, true), { name: 'rating', type: 'number', min: 0, max: 5 }, text('comment', 2000), ...timestamps],
    indexes: ['CREATE UNIQUE INDEX idx_dc_review ON dc_film_reviews (film_id, profile_id)'] });
  save({ name: 'dc_admin_audit_log', type: 'base', listRule: admin, viewRule: admin, createRule: null, updateRule: null, deleteRule: null,
    fields: [relation('admin_user_id', profiles, false), text('action', 30, true), text('target_type', 80, true), text('target_id', 80), { name: 'details', type: 'json', maxSize: 4000 }, ...timestamps] });
  save({ name: 'dc_entries', type: 'base', listRule: '', viewRule: '', createRule: `(${member}) && owner = @request.auth.id && @request.body.legacy_id:isset = false`, updateRule: admin, deleteRule: admin,
    fields: [relation('owner', profiles, false), text('legacy_id', 80), text('name', 42, true), image('photo'), text('photo_url', 1000), { name: 'games', type: 'json', required: true, maxSize: 16000 }, ...timestamps],
    indexes: ['CREATE UNIQUE INDEX idx_dc_legacy_entry ON dc_entries (legacy_id) WHERE legacy_id != ""'] });
  save({ name: 'dc_members_public', type: 'view', listRule: '', viewRule: '', viewQuery: `SELECT id, display_name, slug, character_name, avatar, avatar_url, bio, role, created AS created_at, support_months FROM dc_profiles WHERE status = 'active' AND role != 'pending'` });
  save({ name: 'dc_achievements_public', type: 'view', listRule: '', viewRule: '', viewQuery: `SELECT id, name, description, image, image_url, category, rarity FROM dc_achievements WHERE active = TRUE` });
  save({ name: 'dc_member_achievements_public', type: 'view', listRule: '', viewRule: '', viewQuery: `SELECT pa.id, pa.profile_id, pa.awarded_at, a.id AS achievement_id, a.name, a.description, a.image, a.image_url, a.category, a.rarity FROM dc_profile_achievements pa JOIN dc_achievements a ON a.id = pa.achievement_id JOIN dc_profiles p ON p.id = pa.profile_id WHERE a.active = TRUE AND p.status = 'active' AND p.role != 'pending'` });
  save({ name: 'dc_reviews_public', type: 'view', listRule: '', viewRule: '', viewQuery: `SELECT r.id, r.film_id, r.profile_id, r.rating, r.comment, r.updated AS updated_at, p.display_name FROM dc_film_reviews r JOIN dc_profiles p ON p.id = r.profile_id WHERE p.status = 'active' AND p.role IN ('guilder', 'admin')` });
  const settings = app.settings();
  settings.meta.appName = 'Guilda do Dragão Careca';
  settings.logs.logIP = false;
  app.save(settings);
});
