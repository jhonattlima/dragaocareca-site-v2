// Character sheet following the podcast's own system: one attribute (2 mind … 5 body),
// three abilities, a level granted by the team and a seal that locks the mechanics.
const ALIGNMENTS = ['leal-bom', 'neutro-bom', 'caotico-bom', 'leal-neutro', 'neutro', 'caotico-neutro', 'leal-mau', 'neutro-mau', 'caotico-mau'];
const EMBLEMS = ['arcano', 'guardiao', 'trovador', 'silvestre', 'sombra', 'engenho'];
const PUBLIC = 'id, display_name, slug, character_name, avatar, avatar_url, bio, role, created AS created_at, support_months';
const SHEET = 'species, class_name, alignment, attribute, emblem, abilities, level, sheet_sealed';
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new TextField({ name: 'species', max: 40 }));
  profiles.fields.add(new TextField({ name: 'class_name', max: 40 }));
  profiles.fields.add(new SelectField({ name: 'alignment', maxSelect: 1, values: ALIGNMENTS }));
  profiles.fields.add(new NumberField({ name: 'attribute', min: 2, max: 5, onlyInt: true }));
  profiles.fields.add(new SelectField({ name: 'emblem', maxSelect: 1, values: EMBLEMS }));
  profiles.fields.add(new JSONField({ name: 'abilities', maxSize: 4000 }));
  profiles.fields.add(new NumberField({ name: 'level', min: 0, max: 20, onlyInt: true }));
  profiles.fields.add(new BoolField({ name: 'sheet_sealed' }));
  const locked = '@request.body.phone:changed = false)';
  if (!profiles.updateRule.endsWith(locked)) throw new Error('Regra de atualização de dc_profiles inesperada.');
  profiles.updateRule = profiles.updateRule.slice(0, -1) + ' && @request.body.level:changed = false && @request.body.sheet_sealed:changed = false)';
  app.save(profiles);
  const view = app.findCollectionByNameOrId('dc_members_public');
  view.viewQuery = `SELECT ${PUBLIC}, ${SHEET} FROM dc_profiles WHERE status = 'active' AND role != 'pending'`;
  app.save(view);
}, app => {
  const view = app.findCollectionByNameOrId('dc_members_public');
  view.viewQuery = `SELECT ${PUBLIC} FROM dc_profiles WHERE status = 'active' AND role != 'pending'`;
  app.save(view);
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.updateRule = profiles.updateRule.replace(' && @request.body.level:changed = false && @request.body.sheet_sealed:changed = false)', ')');
  for (const name of SHEET.split(', ')) profiles.fields.removeByName(name);
  app.save(profiles);
});
