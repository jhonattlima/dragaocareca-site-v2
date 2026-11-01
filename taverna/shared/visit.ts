import type { TavernMap } from './movement.ts';
// Landing by a member: never inside a chair, another avatar, a door trigger or the portal's activation zone.
export function visitLanding(map: TavernMap, target: {x:number;y:number}, occupied: {x:number;y:number}[]) {
  const cells: {x:number;y:number}[] = [];
  for (let y = target.y - 4; y <= target.y + 4; y++) for (let x = target.x - 4; x <= target.x + 4; x++) {
    if (Math.hypot(x-target.x,y-target.y) < 1 || !map.walkable(x,y) || map.seat(x,y)
      || map.transitionAt(x,y,{x:x-1,y}) || map.transitionAt(x,y,{x:x+1,y})
      || map.transitionAt(x,y,{x,y:y-1}) || map.transitionAt(x,y,{x,y:y+1})
      || (map.teleport && Math.hypot(x-map.teleport.x,y-map.teleport.y)<3)
      || occupied.some(p => p.x===x && p.y===y)) continue;
    // A floor pocket separated by walls isn't beside the person in any useful sense.
    const adjacent = Math.abs(x-target.x)+Math.abs(y-target.y)<=2;
    if (adjacent) cells.push({x,y});
  }
  cells.sort((a,b)=>Math.hypot(a.x-target.x,a.y-target.y)-Math.hypot(b.x-target.x,b.y-target.y));
  return cells[0] ? {map:map.id,...cells[0],dir:'down' as const} : null;
}
