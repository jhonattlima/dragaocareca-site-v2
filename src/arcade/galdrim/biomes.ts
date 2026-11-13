// The eight places of Nivária on the guild's atlas, in the order Galdrim reaches them.
import type { Surface } from './config.ts';

export type SectionKind = 'slope' | 'rolls' | 'kicker' | 'cliff' | 'bump' | 'gap' | 'floes' | 'stairs' | 'roofs' | 'steep' | 'iceRun';
export type ObstacleKind =
  | 'pedra-p' | 'pedra-g' | 'boneco' | 'espinhos' | 'treno' | 'toco' | 'tronco' | 'galho' | 'barril' | 'placa-gelo'
  | 'coluna' | 'muro' | 'carroca' | 'chamine' | 'urso' | 'foca' | 'rocha';
export type DecorKind =
  | 'pinheiro-a' | 'pinheiro-b' | 'pedra-g' | 'cabana' | 'pescador' | 'juncos' | 'arco' | 'coluna-b' | 'estatua' | 'pedra-runica'
  | 'tocha' | 'lampiao' | 'poco' | 'caverna' | 'arvore-retorcida' | 'iceberg' | 'cristal-gigante' | 'totem' | 'cranio' | 'rocha-esculpida' | 'coruja' | 'raposa'
  | 'lenha' | 'tronco-caido' | 'buraco' | 'escadaria' | 'casa-a' | 'casa-b' | 'casa-c' | 'caixas' | 'colmeia';
export type RailKind = 'tronco' | 'muro' | 'varal' | 'bandeirolas' | 'gelo';

export type Biome = {
  id: string;
  name: string;
  from: number;                     // metres
  surface: Surface;
  sections: readonly (readonly [SectionKind, number])[];
  obstacles: readonly (readonly [ObstacleKind, number])[];
  obstacleRate: number;             // obstacles per gentle section, before difficulty
  decor: readonly (readonly [DecorKind, number])[];
  decorRate: number;                // decor props per 1000 units
  rails: readonly RailKind[];
  railRate: number;                 // chance of a rail on a gentle section
  // Colours of the slope by day: surface, deep fill, rim.
  snow: [number, number, number];
  music: { root: number; scale: readonly number[]; tempo: number };
  event?: 'bear' | 'avalanche';
  wind?: boolean;
};

const PENTA = [0, 2, 4, 7, 9] as const;
const MINOR = [0, 3, 5, 7, 10] as const;
const LYDIAN = [0, 2, 4, 6, 7, 9, 11] as const;

export const BIOMES: readonly Biome[] = [
  {
    id: 'encosta', name: 'Encosta de Nivária', from: 0, surface: 'snow',
    sections: [['slope', 3], ['rolls', 2], ['kicker', 3], ['cliff', 1], ['bump', 1.5]],
    obstacles: [['pedra-p', 3], ['pedra-g', 1], ['boneco', 2]], obstacleRate: 1.1,
    decor: [['pinheiro-b', 2], ['pedra-g', 1]], decorRate: 1.4,
    rails: ['tronco'], railRate: 0.15,
    snow: [0xf6faff, 0xb8cfe6, 0xffffff],
    music: { root: 62, scale: PENTA, tempo: 92 },
  },
  {
    id: 'floresta', name: 'Floresta Invernal', from: 200, surface: 'snow',
    sections: [['rolls', 3], ['slope', 2], ['kicker', 2], ['bump', 2], ['cliff', 1]],
    obstacles: [['toco', 3], ['tronco', 3], ['galho', 2], ['pedra-p', 1], ['boneco', 1]], obstacleRate: 1.5,
    decor: [['pinheiro-a', 5], ['pinheiro-b', 4], ['coruja', 0.4], ['raposa', 0.4], ['lenha', 0.6], ['tronco-caido', 0.4]], decorRate: 5.4,
    rails: ['tronco'], railRate: 0.45,
    snow: [0xf2f8ff, 0xa9c2dc, 0xffffff],
    music: { root: 57, scale: MINOR, tempo: 96 },
  },
  {
    id: 'lago', name: 'Lago de Vidro', from: 500, surface: 'ice',
    sections: [['iceRun', 4], ['gap', 3], ['kicker', 1.5], ['bump', 1]],
    obstacles: [['placa-gelo', 3], ['barril', 2], ['boneco', 1]], obstacleRate: 1.1,
    decor: [['cabana', 1.2], ['pescador', 0.8], ['juncos', 2], ['buraco', 0.8]], decorRate: 2.1,
    rails: ['gelo'], railRate: 0,
    snow: [0xe4f6ff, 0x7fb6d8, 0xf4fdff],
    music: { root: 64, scale: LYDIAN, tempo: 100 },
  },
  {
    id: 'ruinas', name: 'Ruínas sob a Neve', from: 900, surface: 'snow',
    sections: [['stairs', 3], ['slope', 2], ['kicker', 2], ['cliff', 1.5], ['rolls', 1]],
    obstacles: [['coluna', 3], ['muro', 2], ['pedra-p', 1]], obstacleRate: 1.3,
    decor: [['arco', 0.8], ['coluna-b', 2], ['estatua', 0.8], ['pedra-runica', 1], ['tocha', 1], ['escadaria', 0.4]], decorRate: 2.8,
    rails: ['muro'], railRate: 0.5,
    snow: [0xf0f4fa, 0xa7b6c9, 0xffffff],
    music: { root: 55, scale: MINOR, tempo: 88 },
  },
  {
    id: 'vila', name: 'Vila da Tundra', from: 1400, surface: 'snow',
    sections: [['roofs', 4], ['slope', 1.5], ['kicker', 1]],
    obstacles: [['barril', 2], ['carroca', 1.5], ['boneco', 1]], obstacleRate: 1,
    decor: [['lampiao', 2], ['poco', 0.6], ['pinheiro-b', 1], ['casa-a', 1], ['casa-b', 1], ['casa-c', 0.6], ['caixas', 0.8]], decorRate: 3.2,
    rails: ['varal'], railRate: 0.4,
    snow: [0xfbf8f4, 0xc3c4d6, 0xffffff],
    music: { root: 60, scale: PENTA, tempo: 104 },
  },
  {
    id: 'vale-ursos', name: 'Vale dos Ursos', from: 2000, surface: 'snow',
    sections: [['rolls', 3], ['steep', 2], ['kicker', 2], ['cliff', 1.5], ['bump', 1.5]],
    obstacles: [['urso', 2.5], ['pedra-g', 1.5], ['toco', 1.5], ['tronco', 1]], obstacleRate: 1.6,
    decor: [['caverna', 0.6], ['arvore-retorcida', 2.5], ['pinheiro-a', 1.5], ['colmeia', 0.5], ['tronco-caido', 0.4]], decorRate: 2.9,
    rails: ['tronco'], railRate: 0.3,
    snow: [0xf3f6fb, 0xa3b3c8, 0xffffff],
    music: { root: 53, scale: MINOR, tempo: 112 },
    event: 'bear',
  },
  {
    id: 'baia', name: 'Baía Turquesa', from: 2800, surface: 'snow',
    sections: [['floes', 4], ['gap', 2], ['slope', 1], ['kicker', 1.5]],
    obstacles: [['foca', 2], ['placa-gelo', 1.5], ['pedra-p', 1]], obstacleRate: 1.1,
    decor: [['iceberg', 1.6]], decorRate: 1.2,
    rails: ['gelo'], railRate: 0,
    snow: [0xf1fbff, 0x9fd0de, 0xffffff],
    music: { root: 62, scale: LYDIAN, tempo: 108 },
  },
  {
    id: 'cordilheira', name: 'Cordilheira Branca', from: 3800, surface: 'snow',
    sections: [['steep', 4], ['cliff', 2.5], ['kicker', 2], ['rolls', 1]],
    obstacles: [['rocha', 3], ['espinhos', 2], ['pedra-g', 1]], obstacleRate: 1.5,
    decor: [['rocha-esculpida', 1.5], ['totem', 1], ['cristal-gigante', 1], ['cranio', 0.25]], decorRate: 1.6,
    rails: ['bandeirolas'], railRate: 0.4,
    snow: [0xf8fbff, 0xb0c3da, 0xffffff],
    music: { root: 50, scale: MINOR, tempo: 120 },
    event: 'avalanche',
    wind: true,
  },
];

export const BEYOND_NAME = 'Além do mapa de Nivária';
export const LOOP_FROM = 5000;
export const LOOP_LENGTH = 700;

export type Region = { biome: Biome; index: number; from: number; name: string; lap: number };

/** The region at a distance in metres. After the Cordilheira the places come back mixed, a little harder each lap. */
export function regionAt(m: number): Region {
  if (m < LOOP_FROM) {
    let i = BIOMES.length - 1;
    while (i > 0 && m < BIOMES[i].from) i--;
    return { biome: BIOMES[i], index: i, from: BIOMES[i].from, name: BIOMES[i].name, lap: 0 };
  }
  const k = Math.floor((m - LOOP_FROM) / LOOP_LENGTH);
  const order = [1, 2, 3, 6, 4, 5, 7];
  const i = order[k % order.length];
  return { biome: BIOMES[i], index: i, from: LOOP_FROM + k * LOOP_LENGTH, name: BEYOND_NAME, lap: 1 + Math.floor(k / order.length) };
}

/** Next region start after `m` metres. */
export function nextRegionStart(m: number) {
  if (m < LOOP_FROM) for (const b of BIOMES) if (b.from > m) return b.from;
  if (m < LOOP_FROM) return LOOP_FROM;
  return LOOP_FROM + (Math.floor((m - LOOP_FROM) / LOOP_LENGTH) + 1) * LOOP_LENGTH;
}

export const MILESTONES = BIOMES.slice(1).map(b => ({ m: b.from, name: b.name }));
