import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {isTavernMaster} from '../../src/portal/tavern-master.ts';
import {CHARACTER_IDS} from '../../taverna/shared/characters.ts';
test('somente o id exato de administrador ativo recebe permissão do Mestre, sem fallback por nome',()=>{
 const owner={id:'conta-imutavel',role:'admin',status:'active'};
 assert.equal(isTavernMaster(owner,''),false);assert.equal(isTavernMaster(owner,'conta-imutavel'),true);
 assert.equal(isTavernMaster({...owner,id:'outro-admin'},'conta-imutavel'),false);
 assert.equal(isTavernMaster({...owner,role:'guilder'},'conta-imutavel'),false);
 assert.equal(isTavernMaster({...owner,status:'blocked'},'conta-imutavel'),false);
});
test('migração preenche só correspondências únicas, ignora contas ambíguas e mantém catálogo aprovado',async()=>{
 let up;const collection={updateRule:'(@request.body.sheet_sealed:changed = false)',indexes:[],fields:{add(field){assert.deepEqual([...field.values],[...CHARACTER_IDS]);},removeByName(){}}};
 const make=(name,status='active',display_name='')=>({data:{character_name:name,status,display_name,tavern_character:''},getString(key){return this.data[key]||'';},set(key,value){this.data[key]=value;}});
 const rows=[make('Galdrim'),make('Gáldrim'),make('Ória'),make('Vico'),make('Tiamat','blocked'),make('Astatine'),make('','','Troah'),make('Personagem novo','active','Bron')];rows[6].data.status='active';
 const app={findCollectionByNameOrId(){return collection;},findAllRecords(){return rows;},save(){}};
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331217_tavern_characters.js',import.meta.url),'utf8'),{migrate(fn){up=fn;},SelectField:class{constructor(data){Object.assign(this,data);}}});up(app);
 assert.deepEqual(rows.map(r=>r.data.tavern_character),['','','oria','','','astatine','troah','']);
 assert.match(collection.updateRule,/tavern_character:changed = false/);assert.match(collection.indexes[0],/UNIQUE INDEX/);
});
