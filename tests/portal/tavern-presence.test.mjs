import test from 'node:test';
import assert from 'node:assert/strict';
import presence from '../../pocketbase/pb_hooks/lib/tavern-presence.js';
import reminders from '../../pocketbase/pb_hooks/lib/reminders.js';
test('aviso de presença: intervalo deslizante de quatro horas, inclusive virando o dia',()=>{
 const at=Date.parse('2026-11-01T02:59:00Z');
 for(const count of [0,1,2.5,'2',NaN])assert.equal(presence.due(count,0,at),false);
 assert.equal(presence.due(2,0,at),true);assert.equal(presence.due(2,at,at+4*3600000-1),false);assert.equal(presence.due(3,at,at+4*3600000),true);
 const slot='2026-10-31@p'+at.toString(36),before=new Date(at-1000).toISOString();
 assert.equal(reminders.pushFresh(slot,before,at+1000),true);assert.equal(reminders.pushFresh(slot,new Date(at+1).toISOString(),at+1000),false);assert.equal(reminders.pushFresh(slot,before,at+4*3600000+1),false);
});
test('aviso persistente: gera uma vez para todos os aprovados e não depende do processo do jogo',()=>{
 const prior=globalThis.Record;globalThis.Record=class{constructor(){this.data={}}set(k,v){this.data[k]=v}getFloat(k){return this.data[k]||0}};
 const rows=[],state=[];const app={runInTransaction:fn=>fn(app),findFirstRecordByFilter:()=>{if(!state[0])throw Error();return state[0]},findCollectionByNameOrId:n=>n,findRecordsByFilter:()=>[{id:'a'},{id:'b'}],save:r=>{if(r.data.key)state[0]=r;else rows.push(r)}};
 const now=Date.parse('2026-11-01T10:00:00Z');
 try{
  assert.equal(presence.generate(app,1,now),0);assert.equal(presence.generate(app,2,now),2);assert.equal(rows.length,2);assert.equal(rows[0].data.path,'/taverna');
  const resumed={...app,runInTransaction:fn=>fn(app)};
  assert.equal(presence.generate(resumed,3,now+1000),0);assert.equal(rows.length,2);assert.equal(presence.generate(resumed,3,now+4*3600000),2);assert.equal(rows.length,4);
 }finally{globalThis.Record=prior;}
});
