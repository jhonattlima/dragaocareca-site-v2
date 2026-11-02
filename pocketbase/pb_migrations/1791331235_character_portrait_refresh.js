// Repair managed portraits after character reassignment, preserving customized uploads/URLs.
migrate(app => {
  const portraits = require(__hooks + '/lib/character-portraits.js');
  for (const record of app.findAllRecords('dc_profiles')) {
    const previous = record.getString('portrait_default'), avatar = record.getString('avatar_url');
    portraits.apply(record);
    if (previous !== record.getString('portrait_default') || avatar !== record.getString('avatar_url')) app.save(record);
  }
}, () => { throw new Error('Preserve os retratos personalizados; use o backup para reverter.'); });
