export const RADIO_STATIONS=[
 {id:'bardo',name:'Paródias do Bardo',description:'As versões que só a nossa Guilda teria coragem de cantar.'},
 {id:'originais',name:'Originais das Paródias',description:'As músicas que inspiraram as paródias do Bardo.'},
 {id:'aleatorias',name:'Músicas Aleatórias',description:'Uma surpresa atrás da outra para acompanhar a conversa.'},
] as const;
export type RadioStation=typeof RADIO_STATIONS[number]['id'];
export type RadioTrack={id:string;title:string;src:string;duration:number};
export type RadioCatalog=Record<RadioStation,RadioTrack[]>;
export type RadioState={station:RadioStation;index:number;offset:number;at:number;playing:boolean};
export const emptyRadioCatalog=():RadioCatalog=>({bardo:[],originais:[],aleatorias:[]});
export const isRadioStation=(id:unknown):id is RadioStation=>RADIO_STATIONS.some(s=>s.id===id);
export function radioCatalog(value:unknown):RadioCatalog{
 const result=emptyRadioCatalog();if(!value||typeof value!=='object')return result;
 for(const station of RADIO_STATIONS){const list=(value as Record<string,unknown>)[station.id];if(!Array.isArray(list))continue;
  const ids=new Set<string>();for(const t of list){
   if(!t||typeof t.id!=='string'||!t.id||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||typeof t.src!=='string'||!Number.isFinite(t.duration)||t.duration<=0||t.duration>86400)continue;
   const local=/^\/taverna\/radio\/[a-zA-Z0-9_./%-]+$/.test(t.src)&&!t.src.includes('..');
   let remote=false;try{const u=new URL(t.src);remote=u.protocol==='https:'&&!u.username&&!u.password;}catch{}
   if(!local&&!remote)continue;ids.add(t.id);result[station.id].push({id:t.id.slice(0,80),title:t.title.trim().slice(0,120),src:t.src,duration:t.duration});
  }
 }return result;
}
// Server clock is authoritative. An empty room freezes its exact position, also across track boundaries.
export function tickRadio(state:RadioState,catalog:RadioCatalog,occupied:boolean,now=Date.now(),random=Math.random):RadioState{
 const tracks=catalog[state.station];if(!tracks.length)return {...state,index:0,offset:0,at:now,playing:false};
 let index=state.index<tracks.length?state.index:0,offset=state.offset+(state.playing?Math.max(0,now-state.at)/1000:0);
 const total=tracks.reduce((n,t)=>n+t.duration,0);if(offset>total&&state.station!=='aleatorias')offset%=total;
 let guard=0;while(offset>=tracks[index].duration&&guard++<10000){offset-=tracks[index].duration;
  index=state.station==='aleatorias'&&tracks.length>1?(index+1+Math.floor(random()*(tracks.length-1)))%tracks.length:(index+1)%tracks.length;
 }return {...state,index,offset,at:now,playing:occupied};
}
