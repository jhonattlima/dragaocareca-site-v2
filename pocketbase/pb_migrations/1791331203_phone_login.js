// Phone sign-in: the team registers each member's number; codes live in a superuser-only collection.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new TextField({ name: 'phone', max: 16, pattern: '^\\+[1-9][0-9]{9,14}$' }));
  profiles.indexes.push("CREATE UNIQUE INDEX idx_dc_profile_phone ON dc_profiles (phone) WHERE phone != ''");
  const locked = '@request.body.account_linked:changed = false)';
  if (!profiles.updateRule.endsWith(locked)) throw new Error('Regra de atualização de dc_profiles inesperada.');
  profiles.updateRule = profiles.updateRule.slice(0, -1) + ' && @request.body.phone:changed = false)';
  app.save(profiles);
  app.save(new Collection({
    name: 'dc_login_codes', type: 'base', listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'phone', type: 'text', max: 16, required: true },
      { name: 'profile_id', type: 'relation', collectionId: profiles.id, maxSelect: 1, cascadeDelete: true },
      { name: 'channel', type: 'text', max: 20 },
      { name: 'code_hash', type: 'text', max: 128 },
      { name: 'salt', type: 'text', max: 64 },
      { name: 'expires_at', type: 'number' },
      { name: 'attempts', type: 'number', onlyInt: true },
      { name: 'sent_at', type: 'number' },
      { name: 'window_start', type: 'number' },
      { name: 'window_count', type: 'number', onlyInt: true },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_dc_login_codes_phone ON dc_login_codes (phone)'],
  }));
}, app => {
  app.delete(app.findCollectionByNameOrId('dc_login_codes'));
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.updateRule = profiles.updateRule.replace(' && @request.body.phone:changed = false)', ')');
  profiles.indexes = profiles.indexes.filter(index => !index.includes('idx_dc_profile_phone'));
  profiles.fields.removeByName('phone');
  app.save(profiles);
});
