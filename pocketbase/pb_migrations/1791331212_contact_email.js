// A member may add a private contact address after Telegram login without changing auth identity.
migrate(app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.add(new TextField({ name: 'contact_email', max: 254 }));
  profiles.updateRule = profiles.updateRule.replace('@request.body.account_linked:changed = false', '@request.body.account_linked:changed = false && @request.body.contact_email:changed = false');
  app.save(profiles);
}, app => {
  const profiles = app.findCollectionByNameOrId('dc_profiles');
  profiles.fields.removeByName('contact_email');
  profiles.updateRule = profiles.updateRule.replace('@request.body.account_linked:changed = false && @request.body.contact_email:changed = false', '@request.body.account_linked:changed = false');
  app.save(profiles);
});
