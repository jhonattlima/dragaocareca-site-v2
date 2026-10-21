// Historical support credit is entered by an admin when the exact old periods are unavailable.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new NumberField({ name: 'support_months_prior', min: 0, max: 1200, onlyInt: true }));
  profiles.updateRule = profiles.updateRule.replace('@request.body.support_months:changed = false', '@request.body.support_months:changed = false && @request.body.support_months_prior:changed = false');
  app.save(profiles);
}, app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.removeByName('support_months_prior');
  profiles.updateRule = profiles.updateRule.replace('@request.body.support_months:changed = false && @request.body.support_months_prior:changed = false', '@request.body.support_months:changed = false');
  app.save(profiles);
});
