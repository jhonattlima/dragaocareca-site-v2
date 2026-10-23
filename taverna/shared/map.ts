// The Guild's headquarters as walkable maps, shared by the room server and the browser so both agree on
// every step. Each map is a painting of 1536 × 1024 px (public/taverna/mapas/<id>.webp) cut into a grid of
// 48 × 32 cells of 32 px, one module per map in ./maps. Newcomers arrive on the first map, outside the
// building; doors lead from map to map.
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
// screen says in `picture` where on the painting the video goes, in cells (fractions allowed).
export type ThingKind = 'mural' | 'dados' | 'dardos' | 'tela';
type Box = Spot & { w: number; h: number };
export type Thing = { id: string; kind: ThingKind; name: string; area: Box; picture?: Box };

// `grid` has one character per cell: '#' blocks, anything else is walkable. 'v' and '^' are seats (a
// bench, a chair), facing the viewer and with the back to the viewer. A map split into areas names them in
// `areas`, one letter each; on the others every walkable cell is just the room. Only the first map has
// `spawns`, where newcomers arrive. `scale` is how big the characters are drawn: 1, the sprite's own size,
// fits the furniture of the rooms inside; the grounds outside are painted from farther away. `things` are
// what can be used there.
export type MapDefinition = {
  id: string;
  name: string;
  grid: string[];
  areas?: Record<string, string>;
  portals: Portal[];
  spawns?: Spot[];
  scale?: number;
  things?: Thing[];
};

export const FIRST_MAP = chegada.id;
export const MAPS: Record<string, MapDefinition> = Object.fromEntries([
  chegada, hall, galeria, taverna, refeitorio, cozinha, despensa, biblioteca, estudo, conselho,
  cinema, jogos, oficina, quartos, quartoExplorador, quartoErudito, quartoFloresta, musica, banhos, jardim,
].map(map => [map.id, map]));

export const mapImage = (id: string) => `/taverna/mapas/${id}.webp`;
