migrate(app=>{
 const catalog=app.findCollectionByNameOrId('dc_achievements');
 if(!catalog.fields.getByName('badge_image_url'))catalog.fields.add(new TextField({name:'badge_image_url',max:1000}));app.save(catalog);
 for(const [name,from,to] of [['dc_achievements_public','image_url,','image_url, badge_image_url,'],['dc_member_achievements_public','a.image_url,','a.image_url, a.badge_image_url,']]){
  const view=app.findCollectionByNameOrId(name);if(view.viewQuery.indexOf('badge_image_url')<0){view.viewQuery=view.viewQuery.replace(from,to);app.save(view);}
 }
 const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const replacements={mariafifi:'/guild/achievements/maria-fifi.webp',fezoprimeirofeitodaguilda:'/guild/achievements/primeiro-feito.webp'};
 for(const feat of app.findAllRecords('dc_achievements')){const art=replacements[key(feat.getString('name'))];if(art){feat.set('badge_image_url',art);app.save(feat);}}
 const lib=require(__hooks+'/lib/journey-achievements.js');
 for(const spec of lib.DEFINITIONS){let r;try{r=app.findRecordById(catalog.id,spec.id);}catch(_){}if(r)continue;r=new Record(catalog);for(const k of ['id','name','description','rarity','image_url'])r.set(k,spec[k]);r.set('category','Jornada da Guilda');r.set('active',true);app.save(r);}
 for(const profile of app.findAllRecords('dc_profiles'))lib.reconcile(app,profile.id);
},()=>{throw new Error('Preserve medalhas, imagens originais e concessões; use o backup para reverter.');});
