migrate(app => {
 const profiles=app.findCollectionByNameOrId('dc_profiles');
 const owner='@request.auth.id != "" && profile_id = @request.auth.id && @request.auth.status = "active"';
 const relation={name:'profile_id',type:'relation',collectionId:profiles.id,maxSelect:1,required:true,cascadeDelete:true};
 const created={name:'created',type:'autodate',onCreate:true};
 app.save(new Collection({name:'dc_reminder_preferences',type:'base',listRule:owner,viewRule:owner,createRule:null,updateRule:null,deleteRule:null,
  fields:[relation,{name:'enabled',type:'bool'}],indexes:['CREATE UNIQUE INDEX idx_reminder_profile ON dc_reminder_preferences (profile_id)']}));
 const notes=new Collection({name:'dc_notifications',type:'base',listRule:owner,viewRule:owner,createRule:null,updateRule:null,deleteRule:null,
  fields:[relation,{name:'slot',type:'text',required:true,max:30},{name:'title',type:'text',max:100},{name:'body',type:'text',max:300},{name:'read',type:'bool'},created],
  indexes:['CREATE UNIQUE INDEX idx_notification_slot ON dc_notifications (profile_id, slot)']});app.save(notes);
 const subs=new Collection({name:'dc_push_subscriptions',type:'base',listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
  fields:[relation,{name:'endpoint',type:'url',required:true},{name:'p256dh',type:'text',required:true,max:160},{name:'auth',type:'text',required:true,max:80},created],
  indexes:['CREATE UNIQUE INDEX idx_push_endpoint ON dc_push_subscriptions (endpoint)']});app.save(subs);
 app.save(new Collection({name:'dc_push_deliveries',type:'base',listRule:null,viewRule:null,createRule:null,updateRule:null,deleteRule:null,
  fields:[{name:'notification',type:'relation',collectionId:notes.id,required:true,maxSelect:1,cascadeDelete:true},{name:'subscription',type:'relation',collectionId:subs.id,required:true,maxSelect:1,cascadeDelete:true},{name:'sent',type:'bool'},{name:'lease',type:'number'}],
  indexes:['CREATE UNIQUE INDEX idx_push_once ON dc_push_deliveries (notification, subscription)']}));
},app=>{['dc_push_deliveries','dc_push_subscriptions','dc_notifications','dc_reminder_preferences'].forEach(name=>app.delete(app.findCollectionByNameOrId(name)));});
