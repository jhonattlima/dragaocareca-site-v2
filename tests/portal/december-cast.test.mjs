import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {CHARACTER_IDS,characterSheet} from '../../taverna/shared/characters.ts';
import {labCharacterScale,spriteFeet} from '../../taverna/shared/lab.ts';
import {extraActionsFor} from '../../taverna/shared/actions-r18.ts';
import portraits from '../../pocketbase/pb_hooks/lib/character-portraits.js';

for(const [id,ratio] of [['seyffert',1],['kandrik',.75]])test(`${id}: native poses, registration, visual size and source pixels remain intact`,async()=>{
 const root=new URL('../../',import.meta.url),doc=JSON.parse(await readFile(new URL('docs/SEYFFERT-KANDRIK-INTEGRACAO.json',root),'utf8'));
 const entry=doc.characters.find(character=>character.id===id),sheet=id+'-r18';
 assert(CHARACTER_IDS.includes(id));assert.equal(characterSheet(id),sheet);
 assert.equal(labCharacterScale(sheet)/labCharacterScale('galdrim-r18'),ratio);
 assert.equal(spriteFeet(sheet),340/384);assert.deepEqual(extraActionsFor(sheet),['combate','dano','nocaute']);
 for(const file of Object.values(entry.files)){
  const bytes=await readFile(new URL(file.path,root));
  // Git stores text with LF; the delivered Windows JSON uses CRLF. Only EOLs normalize.
  const content=file.checksumEncoding==='utf8-lf'?bytes.toString('utf8').replace(/\r\n/g,'\n'):bytes;
  assert.equal(createHash('sha256').update(content).digest('hex'),file.sha256,file.path);
  if(file.checksumEncoding==='utf8-lf'){
   const crlf=content.replace(/\n/g,'\r\n');
   assert.equal(createHash('sha256').update(crlf.replace(/\r\n/g,'\n')).digest('hex'),file.sha256,'the original EOL convention yields the same strict metadata checksum');
  }
 }
 const atlas=JSON.parse(await readFile(new URL(entry.files.json.path,root),'utf8'));
 assert.equal(Object.keys(atlas.frames).length,172);assert.equal(atlas.meta.density,2);assert.equal(atlas.meta.bodyHeight,84);assert.equal(atlas.meta.baseline,340);
 for(const side of ['frente','direita','costas','esquerda']){
  for(const [group,count] of Object.entries({parado:2,andar:4,acenar:3,sentar:2,beber:3,comemorar:3,falar:3,combate:3,dano:2,nocaute:3})){
   for(let n=1;n<=count;n++){
    const key=`${side}-${group}-${n}`,frame=atlas.frames[key];assert(frame,key);
    assert.deepEqual(frame.sourceSize,{w:512,h:384},key);
    assert(frame.frame.x+frame.frame.w<=atlas.meta.size.w&&frame.frame.y+frame.frame.h<=atlas.meta.size.h,key);
    if(group==='parado'||group==='andar')assert(Math.abs(frame.spriteSourceSize.y+frame.spriteSourceSize.h-340)<=1,key+' feet');
   }
  }
  const alias=atlas.frames[side+'-parado'],idle=atlas.frames[side+'-parado-1'];
  assert.deepEqual(alias.sourceSize,idle.sourceSize);assert.deepEqual(alias.spriteSourceSize,idle.spriteSourceSize);
  if(side!=='costas')for(let n=1;n<=11;n++)assert(atlas.frames[`${side}-expressao-${n}`]);
 }
 const png=await sharp(await readFile(new URL(entry.files.png.path,root))).ensureAlpha().raw().toBuffer();
 const webp=await sharp(await readFile(new URL(entry.files.webp.path,root))).ensureAlpha().raw().toBuffer();
 const visibleHash=bytes=>{const copy=Buffer.from(bytes);for(let i=0;i<copy.length;i+=4)if(!copy[i+3])copy.fill(0,i,i+4);return createHash('sha256').update(copy).digest('hex');};
 assert.equal(visibleHash(png),visibleHash(webp),'WebP preserves every visible source pixel');
 const crop=frame=>{const out=Buffer.alloc(frame.w*frame.h*4);for(let y=0;y<frame.h;y++){const start=((frame.y+y)*atlas.meta.size.w+frame.x)*4;png.copy(out,y*frame.w*4,start,start+frame.w*4);}return out;};
 for(const side of ['frente','direita','costas','esquerda'])assert.equal(visibleHash(crop(atlas.frames[side+'-parado'].frame)),visibleHash(crop(atlas.frames[side+'-parado-1'].frame)),'duplicated atlas alias has identical pixels');
 assert.equal(portraits.CATALOG[id].url,`/guild/portraits/${id}.png`);
 const portrait=await sharp(await readFile(new URL('public'+portraits.CATALOG[id].url,root))).metadata();
 assert.equal(portrait.width,512);assert.equal(portrait.height,512);assert.equal(portrait.hasAlpha,true);
});
