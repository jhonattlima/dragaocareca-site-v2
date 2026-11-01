import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {characterSheet,isCharacterId} from '../../taverna/shared/characters.ts';
import {extraActionsFor} from '../../taverna/shared/actions-r18.ts';
test('Opicutim: identidade dedicada invisível, sem ações corporais extras',()=>{
 assert.ok(isCharacterId('opicutim'));assert.equal(characterSheet('opicutim'),'opicutim-invisivel');assert.deepEqual(extraActionsFor('opicutim-invisivel'),[]);
});
test('migração Opicutim: cadastro privado teleouvinte, sem apoio e sem duplicar; conflitos interrompem',async()=>{
 let up;const rows=[],field={values:['galdrim']},profiles={fields:{getByName:()=>field}};
 class Rec{constructor(){this.data={};this.id='opicutim-test'}set(k,v){this.data[k]=v}getString(k){return this.data[k]||''}setPassword(p){this.password=p}}
 const app={findCollectionByNameOrId:n=>{assert.equal(n,'dc_profiles');return profiles},findAllRecords:()=>rows,save:p=>{if(p instanceof Rec&&!rows.includes(p))rows.push(p)}};
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331231_opicutim.js',import.meta.url),'utf8'),{migrate:f=>up=f,Record:Rec,$security:{randomString:n=>'x'.repeat(n)}});
 up(app);assert.equal(rows.length,1);assert.equal(rows[0].data.role,'teleouvinte');assert.equal(rows[0].data.display_name,'Opicutim');assert.equal(rows[0].data.tavern_character,'opicutim');assert.ok(rows[0].data.phone.startsWith('+55'));assert.equal(rows[0].data.account_linked,false);assert.ok(!('support_months_prior'in rows[0].data));
 up(app);assert.equal(rows.length,1);const conflict=new Rec();conflict.set('display_name','Opicutim');rows.push(conflict);assert.throws(()=>up(app),/ambíguo/);
});
