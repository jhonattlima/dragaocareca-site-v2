// Keep the token renewable across long periods without forcing Telegram members through login again.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.authToken.duration = 94670856; // PocketBase's maximum allowed duration (about 3 years).
  app.save(profiles);
}, app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.authToken.duration = 30 * 24 * 60 * 60;
  app.save(profiles);
});
