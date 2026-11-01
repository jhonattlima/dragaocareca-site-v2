migrate(app=>{
 app.save(new Collection({name:'dc_tavern_notice_state',type:'base',listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
  fields:[{name:'key',type:'text',required:true,max:30},{name:'sent_at',type:'number'}],indexes:['CREATE UNIQUE INDEX idx_tavern_notice_key ON dc_tavern_notice_state (key)']}));
},app=>app.delete(app.findCollectionByNameOrId('dc_tavern_notice_state')));
