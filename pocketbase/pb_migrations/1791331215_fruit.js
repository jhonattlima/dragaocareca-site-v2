migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  const active = '@request.auth.id != "" && @request.auth.status = "active" && @request.auth.role != "pending"';
  const readable = '(' + active + ') && (profile_id = @request.auth.id || shared = true || @request.auth.role = "admin")';
  app.save(new Collection({ name: 'dc_fruit_photos', type: 'base', listRule: readable, viewRule: readable,
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'profile_id', type: 'relation', collectionId: profiles.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'day', type: 'text', required: true, max: 10 },
      { name: 'photo', type: 'file', required: true, maxSelect: 1, maxSize: 8388608, protected: true, mimeTypes: ['image/jpeg','image/png','image/webp'] },
      { name: 'shared', type: 'bool' },
      { name: 'created', type: 'autodate', onCreate: true },
    ], indexes: ['CREATE UNIQUE INDEX idx_fruit_day ON dc_fruit_photos (profile_id, day)'],
  }));
}, app => { app.delete(app.findCollectionByNameOrId('dc_fruit_photos')); });
