// Compatibility for the standalone PocketBase development environment.
migrate(app => {
  const collection = app.findCollectionByNameOrId('dc_profiles');
  const field = collection.fields.getByName('tavern_character');
  field.values = [...new Set([...field.values, 'papaco', 'odac'])];
  app.save(collection);
  const portraits = require(__hooks + '/lib/character-portraits.js');
  const profiles = app.findAllRecords('dc_profiles');
  for (const [character, id, name] of [
    ['papaco', 'a8r5k9kep27eru9', 'Eliel'],
    ['odac', '5563a32f1fd5c97', 'Odac'],
  ]) {
    const exact = profiles.find(profile => profile.id === id);
    const matches = exact ? [exact] : profiles.filter(profile =>
      profile.getString('display_name').trim().toLowerCase() === name.toLowerCase());
    if (matches.length !== 1) continue;
    const profile = matches[0];
    if (profile.getString('status') !== 'active' || profile.getString('role') === 'pending') continue;
    if (profiles.some(other => other.id !== profile.id && other.getString('tavern_character') === character)) {
      throw new Error('Personagem ' + character + ' vinculado a outra conta.');
    }
    profile.set('tavern_character', character);
    if (!profile.getString('character_name')) profile.set('character_name', character === 'papaco' ? 'Papaco' : 'Odac');
    portraits.apply(profile);
    app.save(profile);
  }
}, () => {
  throw new Error('Restaure o backup para reverter os vínculos e preservar os perfis.');
});
