import { boundary } from './interaction.ts';
import type { TavernMap } from './movement.ts';
export const TELEPORT_MS = 650;
export function teleportLanding(maps:Record<string,TavernMap>, from:{map:string;x:number;y:number}, destination:unknown, occupied:{map:string;x:number;y:number}[]) {
  const origin=maps[from.map]?.teleport;
  const portal=maps[from.map]?.furniture?.find(o=>o.thingId===`teleporte-${from.map}`);
  const close=origin && (portal ? boundary(portal,{x:from.x+.5,y:from.y+.7}).distance<=2 : Math.hypot(from.x-origin.x,from.y-origin.y)<=2.5);
  if (!close || typeof destination!=='string' || destination===from.map) return null;
  const map=maps[destination], pad=map?.teleport;
  if (!pad) return null;
  const image=map.furniture?.find(o=>o.thingId===`teleporte-${destination}`);
  const cells=[];
  for(let y=pad.y-4;y<=pad.y+4;y++)for(let x=pad.x-4;x<=pad.x+4;x++) {
    // The widened portal must never cover the arriving avatar's feet.
    const outside=!image || x+.5<image.x-image.w/2-.35 || x+.5>image.x+image.w/2+.35 || y+.7<image.y-image.h-.35 || y+.7>image.y+.35;
    if(outside && Math.hypot(x-pad.x,y-pad.y)>=1.4 && map.walkable(x,y)&&!map.portalAt(x,y)&&!map.seat(x,y)&&!occupied.some(p=>p.map===destination&&p.x===x&&p.y===y)) cells.push({x,y});
  }
  cells.sort((a,b)=>Math.hypot(a.x-pad.x,a.y-pad.y)-Math.hypot(b.x-pad.x,b.y-pad.y));
  return cells[0] ? {map:destination,...cells[0],dir:'down' as const} : null;
}
