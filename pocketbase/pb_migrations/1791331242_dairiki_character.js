migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  const character = profiles.fields.getByName('tavern_character');
  if (!character.values.includes('dairiki')) {
    character.values = [...character.values, 'dairiki'];
    app.save(profiles);
  }

  const portraits = require(__hooks + '/lib/character-portraits.js');
  const key = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const aliases = portraits.CATALOG.dairiki.aliases.map(key);
  const rows = app.findAllRecords('dc_profiles');
  const active = rows.filter(row => row.getString('status') === 'active' && row.getString('role') !== 'pending');
  const byRoster = active.filter(row => row.getString('support_roster_key') === 'dairiki');
  const matches = byRoster.length ? byRoster : active.filter(row => aliases.includes(key(row.getString('display_name'))));
  // Unmatched or ambiguous profiles can be linked in Administração → Personagens.
  if (matches.length !== 1) return;
  const profile = matches[0];
  const current = profile.getString('tavern_character');
  if ((current && current !== 'dairiki') ||
    rows.some(row => row.id !== profile.id && row.getString('tavern_character') === 'dairiki')) return;
  profile.set('tavern_character', 'dairiki');
  if (!profile.getString('character_name').trim()) profile.set('character_name', 'Dairiki');
  portraits.apply(profile);
  app.save(profile);
}, () => {
  throw new Error('Use o backup para reverter o vínculo e preservar o perfil.');
});
