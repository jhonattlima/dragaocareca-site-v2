routerAdd('GET','/api/dc/management/{view}',e=>{
 const lib=require(__hooks+'/lib/event-management.js'),catalog=require(__hooks+'/lib/event-catalog.js'),view=e.request.pathValue('view');lib.member(e.auth);
 if(view==='events')return e.json(200,lib.publicEvents(e.app,e.auth));
 if(view==='archive')return e.json(200,lib.rows(e.app,'dc_scroll_finds','profile_id = {:p}',{p:e.auth.id}).map(lib.serialize));
 if(view==='quests')return e.json(200,{quests:lib.rows(e.app,'dc_manual_quests','published = true').filter(q=>q.getString('audience')==='all'||['admin','guilder'].includes(e.auth.getString('role'))).map(lib.serialize),submissions:lib.rows(e.app,'dc_manual_submissions','profile_id = {:p}',{p:e.auth.id}).map(lib.serialize)});
 lib.admin(e.auth);
 if(view==='admin')return e.json(200,{catalog,scrolls:lib.rows(e.app,'dc_scroll_bank').map(lib.serialize),events:lib.rows(e.app,'dc_events').map(lib.serialize),items:lib.rows(e.app,'dc_event_scrolls').map(lib.serialize),finds:lib.rows(e.app,'dc_scroll_finds').map(lib.serialize),members:lib.rows(e.app,'dc_profiles').map(p=>({id:p.id,name:p.getString('character_name')||p.getString('display_name')})),quests:lib.rows(e.app,'dc_manual_quests').map(lib.serialize),submissions:lib.rows(e.app,'dc_manual_submissions').map(lib.serialize),audit:lib.rows(e.app,'dc_management_audit').slice(-100).reverse().map(lib.serialize)});
 if(view==='stats'){
 const finds=lib.rows(e.app,'dc_scroll_finds'),manual=lib.rows(e.app,'dc_manual_submissions'),logs=lib.rows(e.app,'dc_quest_log'),plays=lib.rows(e.app,'dc_game_plays');
 return e.json(200,lib.rows(e.app,'dc_profiles','status = "active"').map(p=>{const own=logs.filter(l=>l.getString('profile_id')===p.id),games=plays.filter(l=>l.getString('profile_id')===p.id);const word=own.filter(l=>l.getString('quest').startsWith('palavra@'));return{id:p.id,name:p.getString('character_name')||p.getString('display_name'),scrolls:finds.filter(f=>f.getString('profile_id')===p.id).length,first:finds.filter(f=>f.getString('profile_id')===p.id&&f.getBool('first')).length,words:word.filter(l=>l.getInt('score')>0).length,wordAttempts:word.filter(l=>l.getInt('score')>0).reduce((n,l)=>n+7-l.getInt('score'),0),games:games.filter(g=>g.getBool('finished')).length,wordGames:games.filter(g=>g.getString('game')==='palavra'&&g.getBool('finished')).length,challenges:games.filter(g=>g.getString('game')==='desafio'&&g.getBool('finished')).length,trivia:games.filter(g=>g.getString('game')==='trivia'&&g.getBool('finished')).length,quotes:games.filter(g=>g.getString('game')==='quem-disse'&&g.getBool('finished')).length,quests:manual.filter(s=>s.getString('profile_id')===p.id&&!s.getBool('revoked')).length,revoked:manual.filter(s=>s.getString('profile_id')===p.id&&s.getBool('revoked')).length,completions:own.filter(l=>l.getInt('score')>0).length,xp:p.getInt('xp')};}));
 }
 throw new NotFoundError();
},$apis.requireAuth('dc_profiles'));
routerAdd('POST','/api/dc/management/{action}',e=>{
 const lib=require(__hooks+'/lib/event-management.js'),action=e.request.pathValue('action');lib.member(e.auth);const files=(key)=>e.request.header.get('Content-Type').includes('multipart/form-data')?e.findUploadedFiles(key):[];const raw=e.requestInfo().body||{},body=raw.payload?JSON.parse(raw.payload):raw;
 if(action==='save-find')return e.json(200,lib.saveScroll(e.app,e.auth,String(body.id)));
 if(action==='submit')return e.json(200,lib.submit(e.app,e.auth,body,files('photo')));
 if(action==='revoke')return e.json(200,lib.revoke(e.app,e.auth,body));
 return e.json(200,lib.saveAdmin(e.app,e.auth,action.replace('save-',''),body,files('image'),require(__hooks+'/lib/event-catalog.js')));
},$apis.requireAuth('dc_profiles'),$apis.bodyLimit(3*1024*1024));
routerAdd('POST','/api/dc/scroll-discover',e=>{
 const secret=$os.getenv('TAVERNA_SECRET');if(secret.length<32||e.request.header.get('X-Tavern-Key')!==secret)throw new ForbiddenError();
 const b=e.requestInfo().body||{};if(typeof b.profile!=='string'||typeof b.object!=='string')throw new BadRequestError();
 if(!require(__hooks+'/lib/event-catalog.js').objects.some(o=>o.id===b.object))throw new BadRequestError('Móvel desconhecido.');
 return e.json(200,{finds:require(__hooks+'/lib/event-management.js').discover(e.app,b.profile,b.object)});
},$apis.bodyLimit(4096));
routerAdd('GET','/api/dc/released-scrolls',e=>{
 const lib = require(__hooks+'/lib/event-management.js');
 const path = e.request.url.query().get('path');
 const places = require(__hooks+'/lib/event-catalog.js').places;
 const matchesPath = place => place.href === path ||
   (place.region && places.some(region => region.id === place.region && region.href === path));
 const validIds = new Set(places.filter(matchesPath).map(place => place.id));
 const released = lib.rows(e.app,'dc_event_scrolls','first_profile != ""').map(item => {
   const series = /^zorespantano(\d{3})$/.exec(item.getString('scroll'));
   return {id:item.id, ...JSON.parse(item.getString('released')), ...(series ? {series_order:Number(series[1])} : {})};
 });
 return e.json(200, released.filter(row => !path || validIds.has(row.wiki_place)));
});
