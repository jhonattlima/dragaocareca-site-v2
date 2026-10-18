// Quests: a log of what each member completed and the XP it paid. Only the hooks write to it,
// so XP can't be granted from a browser; the total is mirrored on the profile for quick reads.
const PUBLIC = 'id, display_name, slug, character_name, avatar, avatar_url, bio, role, created AS created_at, support_months';
const SHEET = 'species, class_name, alignment, attribute, emblem, abilities, level, sheet_sealed';
migrate(app => {
  const admin = '@request.auth.id != "" && @request.auth.role = "admin" && @request.auth.status = "active"';
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new NumberField({ name: 'xp', min: 0, onlyInt: true }));
  const locked = '@request.body.sheet_sealed:changed = false)';
  if (!profiles.updateRule.endsWith(locked)) throw new Error('Regra de atualização de dc_profiles inesperada.');
  profiles.updateRule = profiles.updateRule.slice(0, -1) + ' && @request.body.xp:changed = false)';
  app.save(profiles);
  app.save(new Collection({
    name: 'dc_quest_log', type: 'base',
    listRule: `profile_id = @request.auth.id || (${admin})`, viewRule: `profile_id = @request.auth.id || (${admin})`,
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'profile_id', type: 'relation', collectionId: profiles.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'quest', type: 'text', max: 40, required: true },
      { name: 'xp', type: 'number', min: 0, onlyInt: true },
      { name: 'score', type: 'number', min: 0, onlyInt: true },
      { name: 'total', type: 'number', min: 0, onlyInt: true },
      { name: 'answers', type: 'json', maxSize: 2000 },
      { name: 'created', type: 'autodate', onCreate: true },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_dc_quest_once ON dc_quest_log (profile_id, quest)'],
  }));
  const view = app.findCollectionByNameOrId('dc_members_public');
  view.viewQuery = `SELECT ${PUBLIC}, ${SHEET}, xp FROM dc_profiles WHERE status = 'active' AND role != 'pending'`;
  app.save(view);
}, app => {
  const view = app.findCollectionByNameOrId('dc_members_public');
  view.viewQuery = `SELECT ${PUBLIC}, ${SHEET} FROM dc_profiles WHERE status = 'active' AND role != 'pending'`;
  app.save(view);
  app.delete(app.findCollectionByNameOrId('dc_quest_log'));
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.updateRule = profiles.updateRule.replace(' && @request.body.xp:changed = false)', ')');
  profiles.fields.removeByName('xp');
  app.save(profiles);
});
