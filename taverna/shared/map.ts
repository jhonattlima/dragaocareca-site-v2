// The Guild's headquarters as a walkable map, shared by the room server and the browser so both agree
// on every step. The art is the wiki's aerial view (1536 × 1024); each grid cell covers 32 × 32 px of it.
// Provisional: walkable cells were marked by hand over the painting, and portals stitch together the
// parts the painting leaves apart (the courtyard behind the roofs, the cinema above the stables).
import type { Dir } from './movement.ts';

export const TILE = 32;

// One character per cell: '#' blocks, any other letter is walkable and names the area it belongs to.
const GRID = [
  '################################################',
  '################################################',
  '################################################',
  '################################################',
  '################################################',
  '################################################',
  '###############################cc###############',
  '######hhhh#####################cc###############',
  '#######hh######################cc###############',
  '#######hh######################cccccccccc#######',
  '#######h############################c###c#######',
  '#######h########ppppppppp###########c###c#######',
  '#######hh#######ppp###ppp###########c###c#######',
  '#######hh########p#####ppp##########c###########',
  '#######hh#######pp#####ppp##########cc##########',
  '#######hh#######pp#####ppp######################',
  '#######hhh######pp####pppp######################',
  '#######hhh######################################',
  '#######hhh######################################',
  '#######hh#######################################',
  '########hh########################gggggg########',
  '########hh#########ee##############ggggggg######',
  '#########hh########eee#ee##########gggggggg#####',
  '##########hhhheeeeeeeeeeggggg#gggggggggggg######',
  '###################ee#####gggggggggggggg########',
  '###################ee#####gggggggg##############',
  '###################ee######ggg##################',
  '###################ee###########################',
  '###################ee###########################',
  '###################ee###########################',
  '###################ee###########################',
  '###################ee###########################',
];

export const AREAS: Record<string, string> = {
  e: 'Entrada da sede',
  h: 'Horta e poço',
  p: 'Pátio do mural de missões',
  c: 'Cinema ao ar livre',
  g: 'Gramado dos estábulos',
};

export type Spot = { x: number; y: number };
export type Portal = { name: string; from: Spot[]; to: Spot & { dir: Dir } };

// Stepping onto any `from` cell lands the traveler on `to`, facing `dir`.
export const PORTALS: Portal[] = [
  { name: 'Porta da sede', from: [{ x: 19, y: 21 }, { x: 20, y: 21 }], to: { x: 17, y: 15, dir: 'up' } },
  { name: 'Saída para a entrada', from: [{ x: 17, y: 16 }], to: { x: 20, y: 22, dir: 'down' } },
  { name: 'Trilha do cinema', from: [{ x: 38, y: 20 }, { x: 39, y: 20 }], to: { x: 36, y: 12, dir: 'up' } },
  { name: 'Escada do cinema', from: [{ x: 36, y: 14 }, { x: 37, y: 14 }], to: { x: 38, y: 21, dir: 'down' } },
];

// Newcomers arrive on the path inside the gate.
// Staggered along the gate path, so the first arrivals don't stand side by side with their names touching.
export const SPAWNS: Spot[] = [[19, 28], [20, 27], [20, 29], [19, 26], [19, 30], [20, 28], [19, 27], [20, 26], [19, 29], [20, 30]].map(([x, y]) => ({ x, y }));

export const SEDE = {
  image: '/wiki/landmarks/guilda-v2.png',
  width: GRID[0].length,
  height: GRID.length,
  grid: GRID,
  areas: AREAS,
  portals: PORTALS,
  spawns: SPAWNS,
};
export type MapDefinition = typeof SEDE;
