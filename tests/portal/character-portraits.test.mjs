import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
import vm from 'node:vm';
import portraits from '../../pocketbase/pb_hooks/lib/character-portraits.js';
import {CHARACTER_IDS} from '../../taverna/shared/characters.ts';
function record(data){return {data:{...data},getString(k){return this.data[k]||''},set(k,v){this.data[k]=v}};}
test('retratos: cada personagem corporal tem arte; vínculo explícito prevalece sobre nome antigo',async()=>{
 for(const id of CHARACTER_IDS.filter(id=>id!=='opicutim')){assert.ok(portraits.CATALOG[id],id);await access(new URL('../../public'+portraits.CATALOG[id].url,import.meta.url));}
 assert.equal(portraits.resolve(record({display_name:'Leonardo'})),'/guild/portraits/aleph.png');
 assert.equal(portraits.resolve(record({display_name:'Leonardo',tavern_character:'kavartu'})),'/guild/portraits/kavartu.png');
 assert.equal(portraits.resolve(record({display_name:'Leonardo',tavern_character:'opicutim'})),'');
});
test('retratos: padrão antigo acompanha troca; fotos customizadas e arquivos ficam preservados',()=>{
 const stale=record({display_name:'Kavartu',tavern_character:'kavartu',portrait_default:'/guild/portraits/bron.png',avatar_url:'/guild/portraits/are.png'});portraits.apply(stale);
 assert.equal(stale.data.portrait_default,'/guild/portraits/kavartu.png');assert.equal(stale.data.avatar_url,'/guild/portraits/kavartu.png');
 const leo=record({display_name:'Leonardo',tavern_character:'aleph',portrait_default:'/guild/portraits/are.png',avatar_url:'/guild/portraits/are.png'});portraits.apply(leo);assert.equal(leo.data.avatar_url,'/guild/portraits/aleph.png');
 for(const data of [{avatar_url:'https://example.test/custom.png'},{avatar:'my-upload.png',avatar_url:'/guild/portraits/are.png'},{avatar_url:'/custom/my-pixel-art.png'}]){const custom=record({...data,tavern_character:'kavartu',portrait_default:'/guild/portraits/are.png'});portraits.apply(custom);assert.equal(custom.data.avatar_url,data.avatar_url);assert.equal(custom.data.avatar,data.avatar);assert.equal(custom.data.portrait_default,'/guild/portraits/kavartu.png');}
 const hidden=record({display_name:'Leonardo',tavern_character:'opicutim',portrait_default:'/guild/portraits/aleph.png',avatar_url:'/guild/portraits/aleph.png'});portraits.apply(hidden);assert.equal(hidden.data.avatar_url,'');
});
test('migração de retratos corrige existentes uma vez e preserva dados da conta',async()=>{
 let up,saves=0;const rows=[record({id:'k',tavern_character:'kavartu',portrait_default:'/guild/portraits/are.png',avatar_url:'/guild/portraits/are.png',role:'guilder'}),record({id:'l',tavern_character:'aleph',portrait_default:'/guild/portraits/are.png',avatar_url:'https://example.test/leo.png',role:'teleouvinte'})];
 vm.runInNewContext(await readFile(new URL('../../pocketbase/pb_migrations/1791331235_character_portrait_refresh.js',import.meta.url),'utf8'),{migrate:f=>up=f,require:()=>portraits,__hooks:'/hooks'});
 const app={findAllRecords:()=>rows,save(){saves++}};up(app);up(app);assert.equal(saves,2);assert.equal(rows[0].data.avatar_url,'/guild/portraits/kavartu.png');assert.equal(rows[1].data.avatar_url,'https://example.test/leo.png');assert.equal(rows[1].data.portrait_default,'/guild/portraits/aleph.png');assert.equal(rows[1].data.role,'teleouvinte');
});
