import {load,save,flush} from './store.ts';
import {isDir,type TavernMap,type Place} from '../shared/movement.ts';
export type LastPlace=Place & {map:string;seatId?:string};
// Shared between room instances, isolated by world and data directory, keyed by immutable account id.
const worlds=new Map<string,Map<string,LastPlace>>();
export function positions(world:string){
  const key=`${process.env.TAVERNA_DATA??''}:${world}`,file=world==='tavernav2'?'v2-positions':'positions';
  let entries=worlds.get(key);
  if(!entries){const raw=load<unknown>(file,{});entries=new Map(raw && typeof raw==='object'&&!Array.isArray(raw)?Object.entries(raw):[]);worlds.set(key,entries);}
  const data=entries;
  return {get:(id:string)=>data.get(id),set:(id:string,place:LastPlace)=>{data.set(id,place);save(file,()=>Object.fromEntries(data));},flush:()=>flush(file)};
}
// Old layouts or occupied seats fall back to the closest free floor, never inside furniture or a door.
export function restorePlace(value:unknown,maps:Record<string,TavernMap>,occupied:LastPlace[]):LastPlace|null {
  if(!value||typeof value!=='object')return null;
  const p=value as LastPlace,map=typeof p.map==='string'&&Object.hasOwn(maps,p.map)?maps[p.map]:null;
  if(!map||!Number.isInteger(p.x)||!Number.isInteger(p.y)||!isDir(p.dir)||p.x<0||p.y<0||p.x>=map.width||p.y>=map.height)return null;
  const free=(x:number,y:number)=>!occupied.some(o=>o.map===p.map&&o.x===x&&o.y===y);
  const seat=map.seats.find(s=>s.id===p.seatId && s.x===p.x && s.y===p.y);
  if(seat&&free(seat.x,seat.y))return {map:p.map,x:seat.x,y:seat.y,dir:seat.rotatable?p.dir:seat.dir,seatId:seat.id};
  const safe=(x:number,y:number)=>map.walkable(x,y)&&!map.portalAt(x,y)&&!map.seat(x,y)&&free(x,y);
  if(!p.seatId&&safe(p.x,p.y))return {map:p.map,x:p.x,y:p.y,dir:p.dir};
  for(let distance=1;distance<map.width+map.height;distance++)for(let y=Math.max(0,p.y-distance);y<=Math.min(map.height-1,p.y+distance);y++){
    const dx=distance-Math.abs(y-p.y);
    for(const x of new Set([p.x-dx,p.x+dx]))if(safe(x,y))return {map:p.map,x,y,dir:p.dir};
  }
  return null;
}
