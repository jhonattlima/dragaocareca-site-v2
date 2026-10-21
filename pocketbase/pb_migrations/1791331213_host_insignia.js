// A host's DC seal takes precedence over supporter medals on every public portrait.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new BoolField({ name: 'is_host' }));
  profiles.updateRule = profiles.updateRule.replace('@request.body.sheet_sealed:changed = false', '@request.body.sheet_sealed:changed = false && @request.body.is_host:changed = false');
  app.save(profiles);
  const view = app.findCollectionByNameOrId('dc_members_public');
  if (!view.viewQuery.includes('support_months,')) throw new Error('Consulta pública de membros inesperada.');
  view.viewQuery = view.viewQuery.replace('support_months,', 'support_months, is_host,');
  app.save(view);
  const hostNames = new Set(['galdrim', 'bron', 'tiamat', 'troah']);
  for (const record of app.findAllRecords('dc_profiles')) {
    if (hostNames.has(record.getString('character_name').trim().toLowerCase()) || hostNames.has(record.getString('display_name').trim().toLowerCase())) {
      record.set('is_host', true);
      app.save(record);
    }
  }
}, app => {
  const view = app.findCollectionByNameOrId('dc_members_public');
  view.viewQuery = view.viewQuery.replace('support_months, is_host,', 'support_months,');
  app.save(view);
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.updateRule = profiles.updateRule.replace('@request.body.sheet_sealed:changed = false && @request.body.is_host:changed = false', '@request.body.sheet_sealed:changed = false');
  profiles.fields.removeByName('is_host');
  app.save(profiles);
});
