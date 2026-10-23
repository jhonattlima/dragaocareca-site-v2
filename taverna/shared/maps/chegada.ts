import type { MapDefinition } from '../map.ts';

// Chegada da Guilda. Art: public/taverna/mapas/chegada.webp, 48 × 32 cells of 32 px.
export default {
  id: 'chegada',
  name: 'Chegada da Guilda',
  grid: [
    '################################################',
    '################################################',
    '################################################',
    '################################c###############',
    '################################c###############',
    '########hhh#####################cc######c#######',
    '########hhh#####################cccccccccc######',
    '#####hhhhhh#####################ccccccccccc#####',
    '######hhhh######################ccccccccccc#####',
    '#########hh#######################ccccccc#ccc###',
    '#########hh################################ccc##',
    '#########hh################################ccc##',
    '########hhh#################################gg##',
    '#########hh#################################gg##',
    '########hhh#################################gg##',
    '#########hh##################################g##',
    '#########hh##########ee#########ggggggg######g##',
    '#########hh######vveeeee#vv########gggg#####gg##',
    '###eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeegggg##',
    '###eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeegggg##',
    '####eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee#eeeeegg#g##',
    '###################eeeee##################gg#g##',
    '###################eeeee##################gggg##',
    '###################eeeee##################gg#g##',
    '###################eeeee##################ggg###',
    '###################eeeee########################',
    '###################eeeee########################',
    '###################eeeee########################',
    '####################eeee########################',
    '####################eeee########################',
    '####################eeee########################',
    '###################eeeee########################',
  ],
  areas: { e: 'Entrada da sede', h: 'Horta e poço', c: 'Cinema ao ar livre', g: 'Estábulos' },
  // The grounds are painted from farther away than the rooms inside.
  scale: 0.6,
  portals: [
    { name: 'Hall de boas-vindas', from: [{ x: 21, y: 16 }, { x: 22, y: 16 }], to: { map: 'hall', x: 24, y: 28, dir: 'up' } },
  ],
  // Newcomers arrive along the gate path, staggered so the first names over their heads do not touch.
  spawns: [{ x: 20, y: 29 }, { x: 23, y: 28 }, { x: 21, y: 27 }, { x: 22, y: 30 }, { x: 20, y: 26 }, { x: 23, y: 26 }, { x: 22, y: 28 }, { x: 21, y: 29 }, { x: 20, y: 31 }, { x: 23, y: 30 }],
} satisfies MapDefinition;
