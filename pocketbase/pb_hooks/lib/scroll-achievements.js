const DEFINITIONS=[
 {id:'scrollfind00001',name:'Caçador de Pergaminhos',description:'Encontrou pelo menos um pergaminho escondido em uma gincana da Taverna.',rarity:'Comum',image_url:'/guild/achievements/cacador-pergaminhos.webp'},
 {id:'scrollfirst0001',name:'Primeiro Descobridor',description:'Foi a primeira pessoa a encontrar um dos pergaminhos de uma gincana da Taverna.',rarity:'Incomum',image_url:'/guild/achievements/primeiro-descobridor.webp'}
];
function grant(app,profileId,first,at){
 const date=new Date((at||Date.now())-10800000).toISOString().slice(0,10),given=[];
 for(const feat of DEFINITIONS.filter((_,i)=>i===0||first)){
  let target;try{target=app.findRecordById('dc_achievements',feat.id);}catch(_){continue;}
  if(!target.getBool('active')||app.findRecordsByFilter('dc_profile_achievements','profile_id={:p} && achievement_id={:a}','',1,0,{p:profileId,a:feat.id}).length)continue;
  const award=new Record(app.findCollectionByNameOrId('dc_profile_achievements'));
  award.set('profile_id',profileId);award.set('achievement_id',feat.id);award.set('awarded_at',date);award.set('notes','Concedido automaticamente pela descoberta de pergaminho na Taverna.');app.save(award);given.push(feat.id);
 }
 return given;
}
module.exports={DEFINITIONS,grant};
