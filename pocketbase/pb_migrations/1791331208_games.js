// Daily games of the quest board: one play per member, game and day, kept while it is under way.
// Only the hooks write here; finishing a play adds its XP to dc_quest_log as "<game>@<day>".
migrate(app => {
  const admin = '@request.auth.id != "" && @request.auth.role = "admin" && @request.auth.status = "active"';
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  app.save(new Collection({
    name: 'dc_game_plays', type: 'base',
    listRule: `profile_id = @request.auth.id || (${admin})`, viewRule: `profile_id = @request.auth.id || (${admin})`,
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'profile_id', type: 'relation', collectionId: profiles.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'game', type: 'text', max: 20, required: true },
      { name: 'day', type: 'text', max: 10, required: true },
      { name: 'state', type: 'json', maxSize: 20000 },
      { name: 'finished', type: 'bool' },
      { name: 'xp', type: 'number', min: 0, onlyInt: true },
      { name: 'created', type: 'autodate', onCreate: true },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ],
    indexes: ['CREATE UNIQUE INDEX idx_dc_game_play_once ON dc_game_plays (profile_id, game, day)'],
  }));
}, app => {
  app.delete(app.findCollectionByNameOrId('dc_game_plays'));
});
