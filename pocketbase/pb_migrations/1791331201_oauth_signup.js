// Existing local instances created before OAuth validation retain their data.
migrate(app => {
  const collection = app.findCollectionByNameOrId('dc_profiles');
  collection.createRule = '(@request.auth.id != "" && @request.auth.role = "admin" && @request.auth.status = "active") || @request.context = "oauth2"';
  app.save(collection);
});
