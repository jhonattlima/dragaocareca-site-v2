// The Guild's headquarters as walkable maps, shared by the room server and the browser so both agree on
// every step. Each map is a painting of 1536 × 1024 px (public/taverna/mapas/<id>.webp) cut into a grid of
// 48 × 32 cells of 32 px, one module per map in ./maps. Newcomers arrive on the first map, outside the
// building; doors lead from map to map.
import { withCuriosities } from './curiosities.ts';
import { R02_MAPS } from './layouts/r02.ts';
import type { Dir } from './movement.ts';
import banhos from './maps/banhos.ts';
import biblioteca from './maps/biblioteca.ts';
import chegada from './maps/chegada.ts';
import cinema from './maps/cinema.ts';
import conselho from './maps/conselho.ts';
import cozinha from './maps/cozinha.ts';
import despensa from './maps/despensa.ts';
import estudo from './maps/estudo.ts';
import galeria from './maps/galeria.ts';
import hall from './maps/hall.ts';
import jardim from './maps/jardim.ts';
import jogos from './maps/jogos.ts';
import musica from './maps/musica.ts';
import oficina from './maps/oficina.ts';
import quartoErudito from './maps/quarto-erudito.ts';
import quartoExplorador from './maps/quarto-explorador.ts';
import quartoFloresta from './maps/quarto-floresta.ts';
import quartos from './maps/quartos.ts';
import refeitorio from './maps/refeitorio.ts';
import taverna from './maps/taverna.ts';

export const TILE = 32;

export type Spot = { x: number; y: number };
// Stepping onto any `from` cell lands the traveler on `to`, on that map, facing `dir`.
export type Portal = { name: string; from: Spot[]; to: Spot & { map: string; dir: Dir } };

// Something on the map a member can use: standing on or next to its `area` (a rectangle of cells), Space
// or E does what its `kind` says (taverna/shared/things.ts). `id` is unique in the whole headquarters. A
// screen says in `picture` where on the painting the video goes, in cells (fractions allowed). A statue's
// plaque reads `text`. A mission opens the site's page at `quest` (a path under the Guild's base) in a
// panel over the map; `action` names what Space does there when the kind's word doesn't fit.
export type ThingKind = 'mural' | 'dados' | 'dardos' | 'tela' | 'teleporte' | 'assento' | 'estatua' | 'missao' | 'bebeholder' | 'ambiente' | 'radio';
type Box = Spot & { w: number; h: number };
export type Thing = { id: string; kind: ThingKind; name: string; area: Box; picture?: Box; text?: string; quest?: string; action?: string };

// `grid` has one character per cell: '#' blocks, anything else is walkable. 'v' and '^' are seats (a
// bench, a chair), facing the viewer and with the back to the viewer. A map split into areas names them in
// `areas`, one letter each; on the others every walkable cell is just the room. Only the first map has
// `spawns`, where newcomers arrive. `scale` is how big the characters are drawn: 1, the sprite's own size,
// fits the furniture of the rooms inside; the grounds outside are painted from farther away. `things` are
// what can be used there. A piece of furniture blocks the floor under the lower part of its silhouette:
// `foot` of it (a tree, only its trunk), none when `solid` is false (a shrub). An image with `frames` is a
// strip of that many equal frames side by side (`bounds` is within the first): the portal's moving light,
// the bebeholder's faces. `shadow` lays a soft contact shadow under a sprite drawn without one.
export type Furniture = {id:string;src:string;x:number;y:number;w:number;h:number;depth:number;bounds:{x:number;y:number;w:number;h:number};contours:Spot[][];mask:string[];thingId?:string;frontCut?:number;split?:number;solid?:boolean;foot?:number;footprint?:readonly [left:number,top:number,right:number,bottom:number];frames?:number;shadow?:boolean};
export type BackgroundAnimation = Box & {id:string;src:string;underlaySrc?:string;frameWidth:number;frameHeight:number;frames:number;columns:number;frameMs:number};
export type MapDefinition = {
  backgroundAnimations?:BackgroundAnimation[];
  furniture?:Furniture[];
  id: string;
  name: string;
  grid: string[];
  areas?: Record<string, string>;
  portals: Portal[];
  spawns?: Spot[];
  scale?: number;
  // Extra camera zoom for a room painted from farther away than the others (the Garden).
  view?: number;
  movement?:{walkMs:number;runMs:number};
  doorReach?:number;
  things?: Thing[];
  // Painting and camera bounds in cells. The original aspect ratio is preserved.
  painting?: Box & { src: string };
  teleport?: Spot;
  seats?: (Spot & {id:string; dir:Dir; anchor:Spot; objectId?:string; depth?:number; rotatable?:boolean; area: Box})[];
  decoration?: (Box & {src:string})[];
  foreground?: (Box & { depth: number })[];
};

export const FIRST_MAP = chegada.id;
export const LEGACY_MAPS: Record<string, MapDefinition> = Object.fromEntries([
  chegada, hall, galeria, taverna, refeitorio, cozinha, despensa, biblioteca, estudo, conselho,
  cinema, jogos, oficina, quartos, quartoExplorador, quartoErudito, quartoFloresta, musica, banhos, jardim,
].map(map => [map.id, map]));

// R02 is opt-in for this local pilot. The normal build retains all 20 original environments.
// The local Astro config defines the same selection the local room server gets in its environment.
declare const __TAVERNA_LAYOUT__: string | undefined;
export const IS_R02 = (typeof __TAVERNA_LAYOUT__ !== 'undefined' && __TAVERNA_LAYOUT__ === 'r02')
  || (typeof process !== 'undefined' && process.env.TAVERNA_LAYOUT === 'r02');
export const V2_MAPS: Record<string, MapDefinition> = withCuriosities({ chegada:{...chegada,doorReach:1}, ...R02_MAPS });
export const MAPS: Record<string, MapDefinition> = IS_R02 ? V2_MAPS : LEGACY_MAPS;

export const mapImage = (id: string) => MAPS[id]?.painting?.src ?? `/taverna/mapas/${id}.webp`;
