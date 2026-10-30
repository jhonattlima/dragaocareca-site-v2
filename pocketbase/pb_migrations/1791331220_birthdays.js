migrate(app=>{
 const profiles=app.findCollectionByNameOrId('dc_profiles');
 profiles.fields.add(new TextField({name:'birthday_md',max:5}));
 profiles.fields.add(new BoolField({name:'birthday_hidden'}));app.save(profiles);
 const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const roster=require(__hooks+'/lib/birthday-roster.js');
 const people=app.findAllRecords('dc_profiles');
 for(const date of roster){
  const names=[date.name].concat(date.aliases||[]).map(fold);
  const matches=people.filter(p=>p.getString('status')==='active' && [p.getString('display_name'),p.getString('character_name')].some(n=>names.indexOf(fold(n))>=0));
  if(matches.length!==1||matches[0].getString('birthday_md'))continue;
  const p=matches[0];p.set('birthday_md',String(date.month).padStart(2,'0')+'-'+String(date.day).padStart(2,'0'));app.save(p);
 }
 const active='@request.auth.id != "" && @request.auth.status = "active" && @request.auth.role != "pending"';
 app.save(new Collection({name:'dc_birthday_wishes',type:'base',listRule:active+' && recipient.status = "active" && recipient.role != "pending" && recipient.birthday_hidden = false && author.status = "active" && author.role != "pending"',viewRule:active+' && recipient.status = "active" && recipient.role != "pending" && recipient.birthday_hidden = false && author.status = "active" && author.role != "pending"',createRule:null,updateRule:null,deleteRule:null,
  fields:[{name:'recipient',type:'relation',collectionId:profiles.id,maxSelect:1,required:true,cascadeDelete:true},{name:'author',type:'relation',collectionId:profiles.id,maxSelect:1,required:true,cascadeDelete:true},{name:'year',type:'number',required:true},{name:'body',type:'text',max:600,required:true},{name:'created',type:'autodate',onCreate:true}],
  indexes:['CREATE UNIQUE INDEX idx_birthday_wish_once ON dc_birthday_wishes (recipient,author,year)']}));
 const notes=app.findCollectionByNameOrId('dc_notifications');notes.fields.add(new TextField({name:'path',max:160}));app.save(notes);
},_app=>{throw new Error('Preserve mensagens e cadastros; use um backup anterior para reverter o banco.');});
