// PocketBase records each migration once; data and field update share its transaction.
// Keep the original score to audit the conversion; new votes use only the ten-point scale.
migrate(app => {
  const collection = app.findCollectionByNameOrId('dc_film_reviews');
  collection.fields.getByName('rating').max = 10;
  collection.fields.add(new NumberField({ name: 'rating_original_five', min: 0, max: 5 }));
  app.save(collection);
  app.findRecordsByFilter('dc_film_reviews', '', '', 0, 0).forEach(row => {
    const previous = row.getFloat('rating');
    row.set('rating_original_five', previous); row.set('rating', previous * 2); app.save(row);
  });
}, _app => {
  throw new Error('A escala 0–10 contém notas novas. Restaure um backup anterior para voltar à escala 0–5 sem perder ou distorcer avaliações.');
});
