const DEFINITIONS=[
 {id:'questfirst00001',name:'Primeira Missão',description:'Concluiu sua primeira missão ou desafio da Guilda.',rarity:'Comum',image_url:'/guild/achievements/primeira-missao.webp'},
 {id:'filmcritic00001',name:'Crítico da Taverna',description:'Deu sua primeira nota a um filme do Filmão Careca.',rarity:'Incomum',image_url:'/guild/achievements/critico-taverna.webp'},
 {id:'scrollfive00001',name:'Explorador de Histórias',description:'Encontrou cinco pergaminhos diferentes nas gincanas da Taverna.',rarity:'Raro',image_url:'/guild/achievements/explorador-historias.webp'}
];
function enabled(app){return !!app.findCollectionByNameOrId('dc_achievements').fields.getByName('badge_image_url');}
const moment=r=>{const n=Date.parse(r.getString('created').replace(' ','T'));return Number.isFinite(n)?n:Date.now();};
function grant(app,id,feat,at){
 let target;try{target=app.findRecordById('dc_achievements',feat.id);}catch(_){return;}
 if(!target.getBool('active')||app.findRecordsByFilter('dc_profile_achievements','profile_id={:p} && achievement_id={:a}','',1,0,{p:id,a:feat.id}).length)return;
 const r=new Record(app.findCollectionByNameOrId('dc_profile_achievements'));r.set('profile_id',id);r.set('achievement_id',feat.id);r.set('awarded_at',new Date(at-10800000).toISOString().slice(0,10));r.set('notes','Concedido automaticamente a partir do histórico da Guilda.');app.save(r);
}
function reconcile(app,id){
 if(!id||!enabled(app))return;const profile=app.findRecordById('dc_profiles',id);if(profile.getString('status')!=='active'||profile.getString('role')==='pending')return;
 const logs=app.findRecordsByFilter('dc_quest_log','profile_id={:p}','created',0,0,{p:id});
 const completed=logs.find(r=>(r.getInt('score')>0||r.getInt('xp')>0)&&/^(manual:|(?:fruta|sangue|filmao|palavra|desafio|trivia|quem-disse)@|ficha$|top5$|campanhas$)/.test(r.getString('quest')));
 if(completed)grant(app,id,DEFINITIONS[0],moment(completed));
 const reviews=app.findRecordsByFilter('dc_film_reviews','profile_id={:p}','created',1,0,{p:id});if(reviews.length)grant(app,id,DEFINITIONS[1],moment(reviews[0]));
 const finds=app.findRecordsByFilter('dc_scroll_finds','profile_id={:p}','created',0,0,{p:id}),seen={};let count=0;
 for(const f of finds){const item=app.findRecordById('dc_event_scrolls',f.getString('item')),key=item.getString('scroll');if(seen[key])continue;seen[key]=true;count++;if(count===5){grant(app,id,DEFINITIONS[2],moment(f));break;}}
}
module.exports={DEFINITIONS,enabled,reconcile};
