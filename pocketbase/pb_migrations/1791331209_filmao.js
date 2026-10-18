// Filmão in the Guild: what the film page needs beyond the catalog, and the conversation around each film.
// - dc_films.meta: what TMDB knows (art, runtime, genres, where to watch in Brazil), refreshed by the hooks.
// - dc_film_sessions.pitch: why whoever picked the film brought it to the table.
// - dc_film_talk: the messages, each pinned to a point of the film so nobody reads past where they are.
// - dc_film_watchers: how far each member has watched and when they last came by.
// Only the hooks (lib/filmao.js) write to the new collections.
migrate(app => {
  const admin = '@request.auth.id != "" && @request.auth.role = "admin" && @request.auth.status = "active"';
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  const films = app.findCollectionByNameOrId('dc_films');
  films.fields.add(new NumberField({ name: 'runtime', min: 0, max: 600, onlyInt: true }));
  films.fields.add(new NumberField({ name: 'tmdb_id', min: 0, onlyInt: true }));
  films.fields.add(new JSONField({ name: 'meta', maxSize: 20000 }));
  app.save(films);
  const sessions = app.findCollectionByNameOrId('dc_film_sessions');
  sessions.fields.add(new TextField({ name: 'pitch', max: 800 }));
  app.save(sessions);

  const timestamps = [{ name: 'created', type: 'autodate', onCreate: true }, { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }];
  const talk = new Collection({
    name: 'dc_film_talk', type: 'base',
    listRule: admin, viewRule: admin, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'film_id', type: 'relation', collectionId: films.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'profile_id', type: 'relation', collectionId: profiles.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'body', type: 'text', max: 600, required: true },
      { name: 'phase', type: 'select', maxSelect: 1, required: true, values: ['antes', 'durante', 'depois'] },
      { name: 'moment', type: 'number', min: 0, max: 600, onlyInt: true },
      { name: 'as_guilder', type: 'bool' },
      { name: 'reactions', type: 'json', maxSize: 8000 },
      { name: 'removed', type: 'bool' },
      ...timestamps,
    ],
    indexes: ['CREATE INDEX idx_dc_film_talk_film ON dc_film_talk (film_id, created)'],
  });
  app.save(talk);
  talk.fields.add(new RelationField({ name: 'reply_to', collectionId: talk.id, maxSelect: 1 }));
  app.save(talk);

  app.save(new Collection({
    name: 'dc_film_watchers', type: 'base',
    listRule: `profile_id = @request.auth.id || (${admin})`, viewRule: `profile_id = @request.auth.id || (${admin})`,
    createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: 'film_id', type: 'relation', collectionId: films.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'profile_id', type: 'relation', collectionId: profiles.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: 'minute', type: 'number', min: 0, max: 600, onlyInt: true },
      { name: 'finished', type: 'bool' },
      { name: 'seen', type: 'text', max: 30 },
      ...timestamps,
    ],
    indexes: ['CREATE UNIQUE INDEX idx_dc_film_watcher ON dc_film_watchers (film_id, profile_id)'],
  }));
}, app => {
  app.delete(app.findCollectionByNameOrId('dc_film_watchers'));
  app.delete(app.findCollectionByNameOrId('dc_film_talk'));
  const sessions = app.findCollectionByNameOrId('dc_film_sessions');
  sessions.fields.removeByName('pitch');
  app.save(sessions);
  const films = app.findCollectionByNameOrId('dc_films');
  ['runtime', 'tmdb_id', 'meta'].forEach(name => films.fields.removeByName(name));
  app.save(films);
});
