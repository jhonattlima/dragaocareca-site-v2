import test from'node:test';import assert from'node:assert/strict';import{readFile}from'node:fs/promises';import sharp from'sharp';
import{wikiPlaces,wikiPlace,placeUrl,SWAMP_MAP,SWAMP_ART,CEMETERY_ART,verdianLandmarks,pirateLandmarks,swampLandmarks}from'../../site/src/wiki/data.ts';
import{fogMask}from'../../site/src/wiki/fog.ts';import catalog from'../../pocketbase/pb_hooks/lib/event-catalog.js';
test('pântano: posição solicitada, cemitério interno e destinos do gerenciador sem alterar lugares existentes',async()=>{
 const city=verdianLandmarks.find(p=>p.name==='Podquest'),swamp=verdianLandmarks.find(p=>p.name==='Pântano dos Sussurros');assert.ok(swamp.x<city.x&&swamp.y<city.y,'noroeste de Podquest');assert.equal(swamp.href,SWAMP_MAP);assert.equal(swamp.tone,'haunted');assert.equal(wikiPlace('cemiterio-sombrio').name,'Cemitério dos Esquecidos');assert.equal(wikiPlaces[0].slug,'podquest');assert.equal(wikiPlace('cemiterio-sombrio').parent,'pantano-dos-sussurros');assert.equal(swampLandmarks[0].href,placeUrl('cemiterio-sombrio'));assert.ok(!pirateLandmarks.some(p=>p.name.includes('Sombrio')||p.name.includes('Sussurros')));
 assert.ok(catalog.places.some(p=>p.id==='pantano-dos-sussurros'&&p.href===SWAMP_MAP));assert.ok(catalog.places.some(p=>p.id==='cemiterio-sombrio'&&p.href==='/wiki/lugares/cemiterio-sombrio'));
 const cemetery=await readFile(new URL('../../site/public'+CEMETERY_ART.src,import.meta.url));const cemeteryMeta=await sharp(cemetery).metadata();assert.equal(cemeteryMeta.width,CEMETERY_ART.width);assert.equal(cemeteryMeta.height,CEMETERY_ART.height);assert.ok(cemetery.length<700000,'mapa próprio do cemitério abaixo de700KB');
 const edge=await sharp(await readFile(new URL('../../site/public/wiki/nevoa/mascara-borda-organica.webp',import.meta.url))).extractChannel(3).raw().toBuffer();for(let n=0;n<512;n++){assert.equal(edge[n],0);assert.equal(edge[511*512+n],0);assert.equal(edge[n*512],0);assert.equal(edge[n*512+511],0);}assert.equal(edge[256*512+256],255,'centro não é apagado');
 const root=new URL('../../site/public',import.meta.url),map=await readFile(new URL('.'+SWAMP_ART.src,root.href+'/'));const meta=await sharp(map).metadata();assert.equal(meta.width,SWAMP_ART.previewWidth);assert.equal(meta.height,SWAMP_ART.previewWidth);assert.ok(map.length<700000,'mapa abaixo de700KB');
 for(const place of swampLandmarks)assert.ok(catalog.places.some(p=>p.href===place.href && p.region==='pantano-dos-sussurros'), place.name);
 for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   const bytes=await readFile(new URL(`./wiki/pantano/atlas-r4/tile-${row}-${col}.webp`,root.href+'/'));
   const tile=await sharp(bytes).metadata();
   assert.deepEqual([tile.width,tile.height],[SWAMP_ART.width/3,SWAMP_ART.height/3]);
 }
 for(const name of ['nevoa-densa-r2','nevoa-transicao-r2']){const img=await readFile(new URL('./wiki/nevoa/'+name+'.webp',root.href+'/')),m=await sharp(img).metadata(),alpha=await sharp(img).extractChannel(3).raw().toBuffer();assert.equal(m.width,512);assert.equal(m.hasAlpha,true);assert.ok(img.length<100000,'névoa abaixo de100KB');assert.ok(alpha.some(a=>a===0)&&alpha.some(a=>a>0&&a<255),'transparência real e transição suave');}
});
test('névoa: clareiras orgânicas acompanham pan/zoom e véu começa antes dos bancos densos',()=>{
 const c=[{x:50,y:50,rx:40,ry:30}],a=fogMask(c,1000,1000,1,0,0),b=fogMask(c,1000,1000,2,25,-10),fringe=fogMask(c,1000,1000,1,0,0,true);assert.equal((a.match(/radial-gradient/g)||[]).length,3);assert.match(a,/376.00px 279.00px at 500.00px 500.00px/);assert.match(b,/752.00px 558.00px at 1025.00px 990.00px/);assert.match(fringe,/330.88px 245.52px/);assert.equal(fogMask([],1000,1000,1,0,0),'linear-gradient(#000, #000)');
});
