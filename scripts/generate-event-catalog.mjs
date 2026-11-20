// Run with Node >=22.12: node --experimental-strip-types scripts/generate-event-catalog.mjs
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\\/g,'/');
const wiki=await import('file:///'+root+'/site/src/wiki/data.ts'),{CURIOSITIES}=await import('file:///'+root+'/taverna/shared/curiosities.ts');
const places=[...wiki.wikiPlaces.map(p=>({id:p.slug,name:p.name,href:wiki.placeUrl(p.slug)})),...wiki.worldContinents.map(p=>({id:p.href,name:p.name,href:p.href})),{id:wiki.pirateArchipelago.href,name:wiki.pirateArchipelago.name,href:wiki.pirateArchipelago.href}];
for(const [parent,list]of [[wiki.CONTINENT_MAP,wiki.verdianLandmarks],[wiki.ICE_CONTINENT_MAP,wiki.nivarianLandmarks],[wiki.DOURAVIA_MAP,wiki.douravianLandmarks],[wiki.BRUMARIA_MAP,wiki.brumarianLandmarks],[wiki.PIRATE_MAP,wiki.pirateLandmarks],[wiki.PODQUEST_MAP,wiki.podquestLandmarks]])for(const p of list){const id=(parent+'#'+p.name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-')).slice(0,120);places.push({id,name:p.name,href:p.href||parent});}
const objects=Object.entries(CURIOSITIES).flatMap(([map,items])=>Object.entries(items).map(([key,item])=>({id:`curiosidade-${map}-${key}`,name:map+' · '+item.name,map})));
fs.writeFileSync(root+'/pocketbase/pb_hooks/lib/event-catalog.js','// Prepared wiki destinations and interactive scenery. Update with new maps, not per event.\nmodule.exports='+JSON.stringify({places,objects},null,2)+';\n');
fs.writeFileSync(root+'/pocketbase/pb_hooks/lib/event-catalog.d.ts','declare const catalog:{places:{id:string;name:string;href:string}[];objects:{id:string;name:string;map:string}[]};export default catalog;\n');
console.log('Catalog generated:',places.length,'wiki destinations,',objects.length,'objects');
