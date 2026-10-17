// Members stay signed in for 30 days (renewed on each visit), so phone codes are rarely needed.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.authToken.duration = 30 * 24 * 60 * 60;
  app.save(profiles);
}, app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.authToken.duration = 86400;
  app.save(profiles);
});
