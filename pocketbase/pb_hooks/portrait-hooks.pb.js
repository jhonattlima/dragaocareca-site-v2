// Default art is assigned only when an account is created or its character binding changes.
onRecordCreate(e=>{
 if(e.record.collection().fields.getByName('portrait_default'))require(__hooks+'/lib/character-portraits.js').apply(e.record);
 e.next();
},'dc_profiles');
onRecordUpdate(e=>{
 if(e.record.getString('tavern_character')!==e.record.original().getString('tavern_character')){
  if(e.record.collection().fields.getByName('portrait_default'))require(__hooks+'/lib/character-portraits.js').apply(e.record);
 }
 e.next();
},'dc_profiles');
