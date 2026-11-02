import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import{createHash}from'node:crypto';import sharp from'sharp';
import{labCharacterScale,spriteDensity,spriteFeet}from'../../taverna/shared/lab.ts';
test('Galdrim com esfera: entrega íntegra, animações completas e corpo preservado nas expressões',async()=>{
 const doc=JSON.parse(await readFile(new URL('../../docs/GALDRIM-ESFERA-INTEGRACAO.json',import.meta.url))),base=new URL('../../public/taverna/sprites/',import.meta.url),a=JSON.parse(await readFile(new URL('galdrim-r18.json',base))),png=await readFile(new URL('galdrim-r18.png',base));
 for(const file of doc.installed){const original=await readFile(new URL('../../'+file.file,import.meta.url)),bytes=file.file.endsWith('.json')?Buffer.from(original.toString('utf8').replace(/\r\n/g,'\n')):original;assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.file);}
 assert.equal(Object.keys(a.frames).length,151);assert.equal(labCharacterScale('galdrim-r18'),1.2);assert.equal(spriteDensity('galdrim-r18'),2);assert.equal(spriteFeet('galdrim-r18'),340/384);assert.equal(a.meta.bodyHeight,84);
 const image=await sharp(png).ensureAlpha().raw().toBuffer(),webp=await sharp(await readFile(new URL('galdrim-r18.webp',base))).ensureAlpha().raw().toBuffer();assert.equal(createHash('sha256').update(image).digest('hex'),createHash('sha256').update(webp).digest('hex'));
 const full=async key=>{const e=a.frames[key],r=e.frame,s=e.spriteSourceSize;return sharp({create:{width:512,height:384,channels:4,background:'#0000'}}).composite([{input:await sharp(png).extract({left:r.x,top:r.y,width:r.w,height:r.h}).png().toBuffer(),left:s.x,top:s.y}]).raw().toBuffer();};
 for(const side of ['frente','direita','costas','esquerda']){
  for(const[group,count]of [['parado',2],['andar',4],['acenar',3],['sentar',2],['beber',3],['comemorar',3],['falar',1],['combate',3],['dano',1],['nocaute',3]])for(let n=1;n<=count;n++)assert.ok(a.frames[`${side}-${group}-${n}`],side+group+n);
  for(let n=1;n<=4;n++){const e=a.frames[`${side}-andar-${n}`];assert.ok(Math.abs(e.spriteSourceSize.y+e.spriteSourceSize.h-340)<=1,'mesma linha dos pés: '+side+n);}
 }
 for(const side of ['frente','direita','esquerda']){const idle=await full(side+'-parado-1'),body=idle.subarray(250*512*4);for(let n=1;n<=11;n++){const pose=await full(side+'-expressao-'+n);assert.ok(body.equals(pose.subarray(250*512*4)),'A expressão não apaga nem cobre o corpo: '+side+n);}}
});
