function clock(now){const d=new Date((now===undefined?Date.now():now)-10800000);return {day:d.toISOString().slice(0,10),md:d.toISOString().slice(5,10),year:d.getUTCFullYear(),hour:d.getUTCHours()};}
function valid(md){if(!/^\d{2}-\d{2}$/.test(md))return false;const d=new Date('2000-'+md+'T12:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(5,10)===md;}
function people(app){return app.findRecordsByFilter('dc_profiles','status = "active" && role != "pending" && birthday_md != "" && birthday_hidden = false','',0,0);}
function today(app,now){const at=clock(now);return people(app).filter(p=>p.getString('birthday_md')===at.md);}
function publicPerson(p){return {id:p.id,slug:p.getString('slug'),name:p.getString('character_name')||p.getString('display_name'),md:p.getString('birthday_md')};}
function generate(app,viewer,now){
 if(viewer.getString('status')!=='active')return;
 const at=clock(now);if(at.hour<8)return;const birthdays=today(app,now);if(!birthdays.length)return;
 const slot=at.day+'@08';if(app.findRecordsByFilter('dc_notifications','profile_id = {:p} && slot = {:s}','',1,0,{p:viewer.id,s:slot}).length)return;
 const note=new Record(app.findCollectionByNameOrId('dc_notifications'));note.set('profile_id',viewer.id);note.set('slot',slot);note.set('title','Tem aniversário na Guilda!');note.set('body',birthdays.map(p=>publicPerson(p).name).join(', ').slice(0,220)+'. Deixe uma mensagem de parabéns no mural.');note.set('path','/aniversarios');
 try{app.save(note);}catch(err){if(!app.findRecordsByFilter('dc_notifications','profile_id = {:p} && slot = {:s}','',1,0,{p:viewer.id,s:slot}).length)throw err;}
}
module.exports={clock,valid,people,today,publicPerson,generate};
