migrate(app => {
  const firstSession = {
    id: 'rpgfirstsess001',
    name: 'Jogar a primeira sessão do RPG da guilda',
    description: 'Participou da primeira sessão de RPG da Guilda do Dragão Careca.',
  };
  const gameMaster = {
    id: 'rpggamemast0001',
    name: 'Mestrar uma sessão para a guilda',
    description: 'Conduziu uma sessão de RPG para a Guilda do Dragão Careca.',
  };
  const players = [
    { key: 'galdrim', aliases: ['Galdrim'] },
    { key: 'darini', aliases: ['Darini', 'Rafael Darini'] },
    { key: 'olziro', aliases: ['Olziro'] },
    { key: 'diego', aliases: ['Diego', 'Diego Rangel', 'Ego Ego', 'Ego Ego (Diego)'] },
    { key: 'edgar', aliases: ['Marcos Dobrowolski', 'Marcos Dobrowolski (LoPan)', 'Marcos LoPan', 'LoPan', 'Marcos Edgar Crowley', 'Edgar'], master: true },
  ];

  const key = name => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const catalog = app.findCollectionByNameOrId('dc_achievements');
  const existing = app.findAllRecords('dc_achievements');
  function findOrCreate(spec) {
    const names = existing.filter(record => key(record.getString('name')) === key(spec.name));
    const match = names.find(record => record.id === spec.id) || (names.length === 1 ? names[0] : null);
    if (names.length > 1 && !match) return null;
    const feat = match || new Record(catalog);
    if (!match) {
      feat.set('id', spec.id);
      feat.set('name', spec.name);
      feat.set('description', spec.description);
      feat.set('category', 'RPG da Guilda');
    }
    if (!match || !feat.getBool('active') || feat.getString('rarity') !== 'Incomum') {
      feat.set('active', true);
      feat.set('rarity', 'Incomum');
      app.save(feat);
    }
    return feat;
  }
  const sessionFeat = findOrCreate(firstSession);
  const masterFeat = findOrCreate(gameMaster);

  const awards = app.findCollectionByNameOrId('dc_profile_achievements');
  function award(profile, feat) {
    if (!feat || app.findRecordsByFilter('dc_profile_achievements',
      'profile_id={:profile} && achievement_id={:feat}', '', 1, 0, {profile: profile.id, feat: feat.id}).length) return;
    const record = new Record(awards);
    record.set('profile_id', profile.id);
    record.set('achievement_id', feat.id);
    record.set('awarded_at', '2026-11-12');
    record.set('notes', 'Concessão registrada em 12/11/2026 a pedido da administração.');
    app.save(record);
  }

  const active = app.findAllRecords('dc_profiles').filter(profile =>
    profile.getString('status') === 'active' && profile.getString('role') !== 'pending');
  for (const player of players) {
    const byRoster = active.filter(profile => profile.getString('support_roster_key') === player.key);
    const aliases = player.aliases.map(key);
    const byName = active.filter(profile => aliases.includes(key(profile.getString('display_name'))));
    const byCharacter = active.filter(profile => profile.getString('tavern_character') === player.key);
    const matches = byRoster.length ? byRoster : byCharacter.length ? byCharacter : byName;
    // Leave unresolved grants for the administrator to assign to the confirmed profile.
    if (matches.length !== 1) continue;
    award(matches[0], sessionFeat);
    if (player.master) award(matches[0], masterFeat);
  }
}, () => {
  throw new Error('Use o backup para reverter os feitos e preservar o histórico de concessões.');
});
