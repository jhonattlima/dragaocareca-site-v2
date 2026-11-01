import {readFileSync} from 'node:fs';
import path from 'node:path';
import {radioCatalog,emptyRadioCatalog} from '../shared/radio.ts';
export function loadRadioCatalog(){
 const file=process.env.TAVERNA_RADIO_CATALOG|| (process.env.TAVERNA_DATA?path.join(process.env.TAVERNA_DATA,'radio-catalog.json'):'');
 if(!file)return emptyRadioCatalog();
 try{return radioCatalog(JSON.parse(readFileSync(file,'utf8')));}catch{console.warn('[taverna] catálogo de rádio indisponível; estações ficam vazias.');return emptyRadioCatalog();}
}
