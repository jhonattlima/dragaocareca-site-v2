migrate(app => {
  const entries = app.findCollectionByNameOrId('dc_entries');
  entries.fields.add(new TextField({ name: 'legacy_created_at', max: 35 }));
  entries.createRule += ' && @request.body.legacy_created_at:isset = false';
  app.save(entries);
});
