// Film sessions no longer require a schedule. Preserve existing dates as historical data.
migrate(app => {
  const sessions = app.findCollectionByNameOrId('dc_film_sessions');
  sessions.fields.getByName('watch_deadline').required = false;
  app.save(sessions);
}, () => {
  throw new Error('A reversão exige revisar as sessões sem prazo; os dados foram preservados.');
});
