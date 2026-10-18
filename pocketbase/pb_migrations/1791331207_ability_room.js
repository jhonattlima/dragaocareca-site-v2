// "O que faz" doubled to 480 characters: three abilities written out in full need more room in the JSON.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.getByName('abilities').maxSize = 8000;
  app.save(profiles);
}, app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.getByName('abilities').maxSize = 4000;
  app.save(profiles);
});
