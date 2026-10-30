routerAdd('GET','/api/dc/birthdays',e=>{
 const lib=require(__hooks+'/lib/birthdays.js'),me=e.auth;
 if(me.getString('status')!=='active'||me.getString('role')==='pending')throw new ForbiddenError('Aguarde a aprovação da conta.');
 const people=lib.people(e.app).map(lib.publicPerson),at=lib.clock();
 e.response.header().set('Cache-Control','private, no-store');return e.json(200,{today:people.filter(p=>p.md===at.md),people,day:at.day});
},$apis.requireAuth('dc_profiles'));
routerAdd('POST','/api/dc/birthdays/date',e=>{
 const lib=require(__hooks+'/lib/birthdays.js'),body=e.requestInfo().body||{},me=e.auth;
 if(me.getString('status')!=='active')throw new ForbiddenError('Conta indisponível.');
 const md=String(body.md||'');if(md&&!lib.valid(md))throw new BadRequestError('Confira o dia e mês do aniversário.');
 const p=e.app.findRecordById('dc_profiles',me.id);p.set('birthday_md',md);p.set('birthday_hidden',body.hidden===true);e.app.save(p);return e.json(200,{ok:true});
},$apis.requireAuth('dc_profiles'),$apis.bodyLimit(2048));
routerAdd('POST','/api/dc/birthdays/wish',e=>{
 const lib=require(__hooks+'/lib/birthdays.js'),me=e.auth,body=e.requestInfo().body||{};
 if(me.getString('status')!=='active'||me.getString('role')==='pending')throw new ForbiddenError('Aguarde aprovação.');
 if(body.remove){const w=e.app.findRecordById('dc_birthday_wishes',String(body.remove));if(w.getString('author')!==me.id && w.getString('recipient')!==me.id && me.getString('role')!=='admin')throw new ForbiddenError('Esta mensagem pertence a outro membro.');e.app.delete(w);return e.json(200,{ok:true});}
 const target=e.app.findRecordById('dc_profiles',String(body.recipient||''));
 if(target.id===me.id||target.getString('status')!=='active'||target.getString('role')==='pending'||target.getBool('birthday_hidden')||target.getString('birthday_md')!==lib.clock().md)throw new BadRequestError('O mural abre no aniversário do membro.');
 const message=String(body.body||'').replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim();if(!message||message.length>600)throw new BadRequestError('Escreva uma mensagem de até 600 caracteres.');
 e.app.runInTransaction(app=>{
  const year=lib.clock().year;let row=app.findRecordsByFilter('dc_birthday_wishes','recipient = {:r} && author = {:a} && year = {:y}','',1,0,{r:target.id,a:me.id,y:year})[0];
  if(!row){row=new Record(app.findCollectionByNameOrId('dc_birthday_wishes'));row.set('recipient',target.id);row.set('author',me.id);row.set('year',year);}row.set('body',message);app.save(row);
 });return e.json(200,{ok:true});
},$apis.requireAuth('dc_profiles'),$apis.bodyLimit(8192));
