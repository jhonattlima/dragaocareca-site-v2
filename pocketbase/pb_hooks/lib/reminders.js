const SLOTS=[10,19];
const MESSAGES=[
 ['Sua próxima aventura cabe em alguns minutos','Tem uma missão esperando por você. Que tal começar com uma fruta?'],
 ['Tiamat guardou seu lugar na Guilda','Uma fruta, um desafio ou uma palavra: escolha sua pequena aventura de hoje.'],
 ['Ainda dá tempo de ganhar XP hoje','O quadro da Guilda continua aberto. Passe por lá e escolha sua missão.'],
 ['Uma pausa para cuidar do aventureiro','Sua fruta de hoje pode render 5 XP. Registre a foto e siga a jornada.'],
];
function slots(now){const d=new Date((now===undefined?Date.now():now)-10800000);return SLOTS.filter(h=>d.getUTCHours()>=h).map(h=>d.toISOString().slice(0,10)+'@'+h);}
function allowedEndpoint(value){return typeof value==='string' && /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)\//i.test(value);}
function generate(app,profile,now){
 let pref;try{pref=app.findFirstRecordByFilter('dc_reminder_preferences','profile_id = {:p}',{p:profile.id});}catch(_){}
 if(pref&&!pref.getBool('enabled'))return;
 const due=slots(now);if(!due.length)return;
 const day=due[0].slice(0,10),logs=app.findRecordsByFilter('dc_quest_log','profile_id = {:p} && quest ~ {:d}','',0,0,{p:profile.id,d:'@'+day});
 if(['palavra','desafio','fruta'].every(k=>logs.some(r=>r.getString('quest')===k+'@'+day)))return;
 due.forEach(slot=>{
  try{app.findFirstRecordByFilter('dc_notifications','profile_id = {:p} && slot = {:s}',{p:profile.id,s:slot});return;}catch(_){}
  const message=MESSAGES[(Number(day.slice(-2))+(slot.endsWith('@19')?1:0))%MESSAGES.length];
  const row=new Record(app.findCollectionByNameOrId('dc_notifications'));row.set('profile_id',profile.id);row.set('slot',slot);row.set('title',message[0]);row.set('body',message[1]);
  try{app.save(row);}catch(err){try{app.findFirstRecordByFilter('dc_notifications','profile_id = {:p} && slot = {:s}',{p:profile.id,s:slot});}catch(_){throw err;}}
 });
}
// Push only a fresh scheduled reminder that this device had opted into beforehand.
function pushFresh(slot,subscribedAt,now){
 const presence=/^\d{4}-\d{2}-\d{2}@p([a-z0-9]+)$/.exec(slot);
 if(!presence&&!/^\d{4}-\d{2}-\d{2}@(08|10|19)$/.test(slot))return false;
 const at=presence?parseInt(presence[1],36):Date.parse(slot.slice(0,10)+'T'+slot.slice(11)+':00:00-03:00');
 const subscribed=Date.parse(String(subscribedAt).replace(' ','T'));
 const clock=now===undefined?Date.now():now;
 return Number.isFinite(subscribed)&&subscribed<=at&&clock>=at&&clock-at<=4*3600000;
}
module.exports={SLOTS,MESSAGES,slots,generate,allowedEndpoint,pushFresh};
