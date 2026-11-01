import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
import {costumeAtlas} from '../../taverna/shared/costumes.ts';
test('Kavartu: substitui ARE somente na conta exata, mantém dono do ARE e é idempotente',async()=>{
 let up;const field={values:['are']},collection={fields:{getByName:()=>field}};
 const row=(id,name,character)=>({id,data:{display_name:name,character_name:name,status:'active',role:'guilder',tavern_character:character},getString(k){return this.data[k]||''},set(k,v){this.data[k]=v}});
 const k=row('k','Kavartu','are'),are=row('a','ARE','are'),rows=[k,are],app={findCollectionByNameOrId:()=>collection,findAllRecords:()=>rows,save(){}};
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331232_kavartu_character.js',import.meta.url),'utf8'),{migrate:f=>up=f});
 up(app);up(app);assert.equal(k.data.tavern_character,'kavartu');assert.equal(are.data.tavern_character,'are');assert.equal(field.values.filter(v=>v==='kavartu').length,1);
 rows.push(row('duplicate','Kavartu','are'));assert.throws(()=>up(app),/mais de uma conta/);
 rows.pop();k.data.tavern_character='galdrim';assert.throws(()=>up(app),/outro personagem/);
});
test('Rodoy: touca exclusiva e reversível sem alterar identidade nem faltar frames',async()=>{
 assert.equal(costumeAtlas('rodoy-r18'),'rodoy-natal-v2-r18');assert.equal(costumeAtlas('kavartu-r18'),'kavartu-r18');assert.equal(costumeAtlas('galdrim-r18'),'galdrim-r18');
 const load=async id=>JSON.parse(await readFile(new URL(`../../public/taverna/sprites/${id}.json`,import.meta.url),'utf8'));
 const a=await load('rodoy-r18'),b=await load('rodoy-natal-v2-r18');assert.deepEqual(Object.keys(a.frames).sort(),Object.keys(b.frames).sort());assert.equal(Object.keys(b.frames).length,151);
 assert.equal(a.meta.bodyHeight,b.meta.bodyHeight);
});
