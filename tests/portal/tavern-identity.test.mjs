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
 let up;const collection={updateRule:'(@request.body.sheet_sealed:changed = false)',indexes:[],fields:{add(field){assert.equal(field.values.length,18);assert.ok(field.values.every(id=>CHARACTER_IDS.includes(id)));},removeByName(){}}};
 const make=(name,status='active',display_name='')=>({data:{character_name:name,status,display_name,tavern_character:''},getString(key){return this.data[key]||'';},set(key,value){this.data[key]=value;}});
 const rows=[make('Galdrim'),make('Gáldrim'),make('Ória'),make('Vico'),make('Tiamat','blocked'),make('Astatine'),make('','','Troah'),make('Personagem novo','active','Bron')];rows[6].data.status='active';
 const app={findCollectionByNameOrId(){return collection;},findAllRecords(){return rows;},save(){}};
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331217_tavern_characters.js',import.meta.url),'utf8'),{migrate(fn){up=fn;},SelectField:class{constructor(data){Object.assign(this,data);}}});up(app);
 assert.deepEqual(rows.map(r=>r.data.tavern_character),['','','oria','','','astatine','troah','']);
 assert.match(collection.updateRule,/tavern_character:changed = false/);assert.match(collection.indexes[0],/UNIQUE INDEX/);
});

test('permissão persistente vale para os dois administradores, sem depender de nomes ou variável',()=>{
 for(const id of ['conta-galdrim','conta-molina']){
  const p={id,role:'admin',status:'active',tavern_master:true};
  assert.equal(isTavernMaster(p,''),true);
  assert.equal(isTavernMaster({...p,role:'guilder'},''),false);
  assert.equal(isTavernMaster({...p,status:'blocked'},''),false);
  assert.equal(isTavernMaster({...p,tavern_master:false},''),false);
 }
});
test('migração autoriza só Galdrim e Rodrigo administradores atuais, sem promover duplicatas ou membros',async()=>{
 let up;const collection={updateRule:'@request.body.tavern_character:changed = false',fields:{add(){}}};
 const make=(id,name,role='admin',status='active',character='')=>({id,data:{display_name:name,role,status,tavern_character:character,tavern_master:false},getString(key){return this.data[key]||'';},set(key,v){this.data[key]=v;}});
 const source=await readFile(new URL('../../pocketbase/pb_migrations/1791331218_tavern_masters.js',import.meta.url),'utf8');
 vm.runInNewContext(source,{migrate(fn){up=fn;},BoolField:class{constructor(data){Object.assign(this,data);}}});
 const apply=rows=>up({findCollectionByNameOrId(){return collection;},findAllRecords(){return rows;},save(){}});
 const rows=[make('g','Gáldrim'),make('r','Rodrigo Molina'),make('other','Outro admin'),make('member','Galdrim','guilder'),make('blocked','Molina','admin','blocked')];
 apply(rows);assert.deepEqual(rows.map(p=>p.data.tavern_master),[true,true,false,false,false]);assert.deepEqual(rows.slice(0,2).map(p=>p.data.tavern_character),['galdrim','molina']);
 rows[0].data.display_name='Outro nome';assert.equal(isTavernMaster({id:rows[0].id,...rows[0].data},''),true);
 const ambiguous=[make('a','Galdrim'),make('b','Galdrim'),make('c','Rodrigo','admin','active','bron')];
 apply(ambiguous);assert.ok(ambiguous.every(p=>!p.data.tavern_master));
 const conflict=[make('c1','Galdrim','admin','active','molina')];apply(conflict);assert.equal(conflict[0].data.tavern_master,false);
});

test('R18: catálogo completo preserva vínculo existente e só associa novos nomes únicos aprovados',async()=>{
 let up;const field={values:[]},collection={fields:{getByName(){return field;}}};
 const make=(id,name,role='guilder',status='active',character='')=>({id,data:{display_name:name,role,status,tavern_character:character},getString(k){return this.data[k]||'';},set(k,v){this.data[k]=v;}});
 const rows=[make('leo','Léo'),make('old','Personagem renomeado','guilder','active','oria'),make('a','Nyx'),make('b','Filha de Jaci'),make('blocked','Diego','guilder','blocked'),make('pending','FPMilk','pending'),make('milk','Felipe Milk')];
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331221_ready_characters.js',import.meta.url),'utf8'),{migrate(fn){up=fn;}});
 const app={findCollectionByNameOrId(){return collection;},findAllRecords(){return rows;},save(){}};up(app);
 assert.deepEqual([...field.values],CHARACTER_IDS.filter(id=>!['anya','sr-composto','olziro','mr-flowers','pramex','ultra-mesmo','mana-francis','opicutim','kavartu','sora','benan-danti','cooper','dairiki','papaco','odac'].includes(id)));assert.deepEqual(rows.map(p=>p.data.tavern_character),['aleph','oria','','','','','fpmilk']);
 rows[0].data.display_name='Novo nome';up(app);assert.equal(rows[0].data.tavern_character,'aleph');
});

test('R4 final: Anya e os seis personagens novos entram no catálogo; vínculo só para nome único e conta livre',async()=>{
 const migrations=['1791331223_anya_character.js','1791331224_r4_characters.js'];
 const field={values:CHARACTER_IDS.filter(id=>!['anya','sr-composto','olziro','mr-flowers','pramex','ultra-mesmo','mana-francis','opicutim','kavartu','sora','benan-danti','cooper','dairiki','papaco','odac'].includes(id))},collection={fields:{getByName(){return field;}}};
 const make=(id,name,role='guilder',status='active',character='')=>({id,data:{display_name:name,role,status,tavern_character:character},getString(k){return this.data[k]||'';},set(k,v){this.data[k]=v;}});
 const rows=[make('a','Annia'),make('m','Marcos Guilherme'),make('o1','Olziro'),make('o2','Olziro'),make('f','Mr. Flowers','pending'),make('p','Pramex','guilder','blocked'),make('u','UltraRSNH','guilder','active','galdrim'),make('mf','Mana Francis')];
 const app={findCollectionByNameOrId(){return collection;},findAllRecords(){return rows;},save(){}};
 for(const file of migrations){let up;vm.runInNewContext(await readFile(new URL(`../../pocketbase/pb_migrations/${file}`,import.meta.url),'utf8'),{migrate(fn){up=fn;}});up(app);up(app);}
 assert.deepEqual([...field.values].sort(),CHARACTER_IDS.filter(id=>!['opicutim','kavartu','sora','benan-danti','cooper','dairiki','papaco','odac'].includes(id)).sort());
 assert.deepEqual(rows.map(p=>p.data.tavern_character),['anya','sr-composto','','','','','galdrim','mana-francis']);
});

test('Papaco e Odac: vínculos confirmados, retratos personalizados preservados e nomes ambíguos ignorados',async()=>{
 const {createRequire}=await import('node:module');
 const portraits=createRequire(import.meta.url)('../../pocketbase/pb_hooks/lib/character-portraits.js');
 let up;const field={values:[]};
 const make=(id,name,extra={})=>({id,data:{display_name:name,status:'active',role:'guilder',...extra},getString(k){return this.data[k]||'';},set(k,v){this.data[k]=v;}});
 const rows=[make('a8r5k9kep27eru9','Eliel',{avatar_url:'https://example.test/custom.png'}),make('5563a32f1fd5c97','Odac')];
 const app={findCollectionByNameOrId(){return {fields:{getByName(){return field;}}};},findAllRecords(){return rows;},save(){}};
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331244_papaco_odac_characters.js',import.meta.url),'utf8'),{migrate(fn){up=fn;},__hooks:'hooks',require(){return portraits;}});
 up(app);up(app);
 assert.deepEqual(rows.map(row=>row.data.tavern_character),['papaco','odac']);
 assert.equal(rows[0].data.avatar_url,'https://example.test/custom.png');
 assert.equal(rows[1].data.avatar_url,'/guild/portraits/odac.png');
 assert.deepEqual([...field.values].sort(),['odac','papaco']);
 rows.splice(0,rows.length,make('a','Eliel'),make('b','Eliel'),make('c','Odac',{status:'blocked'}));
 up(app);assert.ok(rows.every(row=>!row.data.tavern_character));
});
