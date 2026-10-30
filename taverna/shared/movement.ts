// Movement rules of the Taverna, run by the room server (the authority) and by the browser (to move the
// player's own avatar at once, before the server answers). Pure functions over compiled maps.
import { boundary } from './interaction.ts';
import type { MapDefinition, Portal, Spot, Thing } from './map.ts';

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, Spot> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
export const isDir = (value: unknown): value is Dir => typeof value === 'string' && Object.hasOwn(DIRS, value);

// One cell per STEP_MS while walking and per RUN_MS while running (Shift held, or the run button). The
// server lets a short burst through (network jitter bunches messages together) and refuses anything
// faster than running on average.
export const STEP_MS = 100;
export const RUN_MS = 60;
export const STEP_BURST = 4;
// Explicit per-map pacing keeps the inner garden and all interiors at their existing speed.
export const stepDuration=(map:Pick<MapDefinition,'movement'>|undefined,run=false)=>
  run ? map?.movement?.runMs??RUN_MS : map?.movement?.walkMs??STEP_MS;
// Delayed snapshots catch up continuously; ordinary movement never needs a fade or a position jump.
export const smoothMoveDuration=(cells:number,pace:number)=>Math.max(1,Math.min(pace*Math.max(0,cells),pace*1.5));

export type Place = Spot & { dir: Dir };
export type TavernMap = ReturnType<typeof compileMap>;

// Seat cells and the way a traveler sitting there faces. They are walked over like floor; a traveler who
// stops on one sits down.
const SEATS: Record<string, Dir> = { v: 'down', '^': 'up' };

export function compileMap(definition: MapDefinition) {
  const { grid } = definition, width = grid[0].length, height = grid.length;
  const portals = new Map<number, Portal>();
  for (const portal of definition.portals) for (const spot of portal.from) portals.set(spot.y * width + spot.x, portal);
  const inside = (x: number, y: number) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height;
  // The area key of a walkable cell ('' when blocked or off the map).
  const area = (x: number, y: number) => (inside(x, y) && grid[y][x] !== '#' ? grid[y][x] : '');
  const seat = (x: number, y: number): Dir | null => definition.seats?.find(s=>s.x===x&&s.y===y)?.dir ?? SEATS[area(x, y)] ?? null;
  // A seat is part of the area beside it: the first cell around that is floor.
  const around = (x: number, y: number) => {
    for (let reach = 1; reach <= 3; reach++) {
      for (const d of Object.values(DIRS)) {
        const X = x + d.x * reach, Y = y + d.y * reach;
        if (area(X, Y) && !seat(X, Y)) return area(X, Y);
      }
    }
    return '';
  };
  // What can be used from a cell: a thing whose area is at most a cell away.
  const thingAt = (x: number, y: number): Thing | null =>
    definition.things?.find(t => {
      const o=definition.furniture?.find(o=>o.thingId===t.id);
      if(o)return boundary(o,{x:x+.5,y:y+.7}).distance<=2;
      const a=t.area;return x>=a.x-1&&x<=a.x+a.w&&y>=a.y-1&&y<=a.y+a.h;
    }) ?? null;
  const seats:NonNullable<MapDefinition['seats']> = definition.seats ?? grid.flatMap((row,y)=>[...row].flatMap((c,x)=>c==='^'||c==='v'?[{id:`${definition.id}-${x}-${y}`,x,y,dir:SEATS[c],anchor:{x:x+.5,y:y+.7},area:{x,y,w:1,h:1}}]:[]));
  return {
    ...definition,
    width,
    height,
    seats,
    thingAt,
    area,
    seat,
    // What the player is told about where they stand: the area's name, or the room's.
    areaName: (x: number, y: number) => (area(x, y) ? (definition.areas?.[seat(x, y) ? around(x, y) : area(x, y)] ?? definition.name) : ''),
    walkable: (x: number, y: number) => area(x, y) !== '',
    // Up to `doorReach` cells in front of a door, walking straight towards it, already goes through:
    // in front means within the door's width, towards means a step across the door line. Walking past
    // a door along the wall never does, and walking away from a landing cannot bounce back.
    transitionAt: (x:number,y:number,from:Spot):Portal|null=>{
      if(!inside(x,y))return null;
      const exact=portals.get(y*width+x);if(exact)return exact;
      const reach=definition.doorReach??0;
      if(!reach)return null;
      return definition.portals.find(p=>{
        const vertical=p.from.every(d=>d.x===p.from[0].x); // the door line runs up and down: crossed sideways
        const line=vertical?p.from[0].x:p.from[0].y, along=vertical?y:x, span=p.from.map(d=>vertical?d.y:d.x);
        if(along<Math.min(...span)||along>Math.max(...span))return false;
        if(vertical?from.y!==y:from.x!==x)return false;
        const next=Math.abs((vertical?x:y)-line),before=Math.abs((vertical?from.x:from.y)-line);
        return next<=reach&&next<before;
      })??null;
    },
    portalAt: (x: number, y: number): Portal | null => (inside(x, y) ? (portals.get(y * width + x) ?? null) : null),
  };
}

export const compileMaps = (definitions: Record<string, MapDefinition>): Record<string, TavernMap> =>
  Object.fromEntries(Object.entries(definitions).map(([id, definition]) => [id, compileMap(definition)]));

export type Step = Place & { map: string; moved: boolean; portal: Portal | null };

// Two directions across each other (up and left, say): together they make a diagonal step.
export const across = (a: Dir, b: Dir | null | undefined): b is Dir => !!b && (DIRS[a].x === 0) !== (DIRS[b].x === 0);

// One step towards `dir`: always turns to face it, moves when the cell ahead is walkable, and follows a
// portal found there, which may lead to another map. With `side` (across `dir`) the step is diagonal,
// when both cells beside it are free too (no cutting corners); against a wall it slides along it.
export function step(map: TavernMap, from: Spot, dir: Dir, side?: Dir | null): Step {
  if (across(dir, side)) {
    const x = from.x + DIRS[dir].x + DIRS[side].x, y = from.y + DIRS[dir].y + DIRS[side].y;
    const free = map.walkable(x, y) && map.walkable(from.x + DIRS[dir].x, from.y + DIRS[dir].y) && map.walkable(from.x + DIRS[side].x, from.y + DIRS[side].y);
    if (free && !map.transitionAt(x, y, from)) return { map: map.id, x, y, dir, moved: true, portal: null };
    const straight = step(map, from, dir);
    if (straight.moved) return straight;
    const slide = step(map, from, side);
    return slide.moved ? { ...slide, dir: slide.map === map.id ? dir : slide.dir } : straight;
  }
  const x = from.x + DIRS[dir].x, y = from.y + DIRS[dir].y;
  if (!map.walkable(x, y)) return { map: map.id, x: from.x, y: from.y, dir, moved: false, portal: null };
  const portal = map.transitionAt(x, y, from);
  return portal ? { ...portal.to, moved: true, portal } : { map: map.id, x, y, dir, moved: true, portal: null };
}

// The directions that walk from `from` to `to` (a click or tap on the map). Portals along the way are
// stepped around, unless the portal is the destination. When `to` cannot be reached (a roof, a tree)
// the walk ends at the reachable cell closest to it.
export function findPath(map: TavernMap, from: Spot, to: Spot): Dir[] {
  const key = (x: number, y: number) => y * map.width + x;
  const came = new Map<number, { prev: number; dir: Dir }>();
  const doorTarget=map.portalAt(to.x,to.y) ?? map.portals.find(p=>p.from.some(s=>Math.abs(s.x-to.x)+Math.abs(s.y-to.y)<=1));
  const start = key(from.x, from.y);
  const distance = (x: number, y: number) => Math.abs(x - to.x) + Math.abs(y - to.y);
  let best = start, bestDistance = distance(from.x, from.y);
  const queue: Spot[] = [from];
  came.set(start, { prev: -1, dir: 'down' });
  for (let i = 0; i < queue.length && bestDistance > 0; i++) {
    const cell = queue[i];
    for (const dir of Object.keys(DIRS) as Dir[]) {
      const x = cell.x + DIRS[dir].x, y = cell.y + DIRS[dir].y, next = key(x, y);
      if (came.has(next) || !map.walkable(x, y)) continue;
      const transition=map.transitionAt(x,y,cell);
      const target=(x===to.x&&y===to.y)||!!(doorTarget&&transition===doorTarget);
      if(transition&&!target)continue;
      came.set(next, { prev: key(cell.x, cell.y), dir });
      if(target || distance(x,y)<bestDistance){best=next;bestDistance=target?0:distance(x,y);}
      if (!map.transitionAt(x,y,cell)) queue.push({ x, y });
    }
  }
  const path: Dir[] = [];
  for (let at = best; at !== start; at = came.get(at)!.prev) path.push(came.get(at)!.dir);
  return path.reverse();
}

export type Move = { dir: Dir; side: Dir | null };
// A path of single steps walked as diagonals where the floor allows: two steps across each other become
// one, facing the way the whole walk goes most (down a long way faces the viewer).
export function diagonalPath(map: TavernMap, from: Spot, path: Dir[]): Move[] {
  const dx = path.reduce((s, d) => s + DIRS[d].x, 0), dy = path.reduce((s, d) => s + DIRS[d].y, 0);
  const vertical = Math.abs(dy) >= Math.abs(dx), moves: Move[] = [];
  let at: Spot = from;
  for (let i = 0; i < path.length; i++) {
    const a = path[i], b = path[i + 1];
    if (across(a, b)) {
      const [dir, side] = (DIRS[a].x === 0) === vertical ? [a, b] : [b, a];
      const next = step(map, at, dir, side);
      if (next.map === map.id && !next.portal && Math.abs(next.x - at.x) === 1 && Math.abs(next.y - at.y) === 1) { moves.push({ dir, side }); at = next; i++; continue; }
    }
    moves.push({ dir: a, side: null });
    const next = step(map, at, a); at = next;
  }
  return moves;
}
