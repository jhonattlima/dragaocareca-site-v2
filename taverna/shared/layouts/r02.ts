// Local R02 assembly. Paintings are the original PNGs, with their aspect ratio and alpha intact.
// The logical canvas remains 48 × 32 so the unchanged exterior still arrives at Hall (24, 28).
// Furniture masks are a conservative first pass; foreground occlusion awaits separate art layers.
import { arrangeFurniture, PORTAL_AT } from './furniture.ts';
import { RUN_MS, STEP_MS } from '../movement.ts';
import type { MapDefinition, Portal, Spot, Thing } from '../map.ts';

type Rect = [number, number, number, number]; // normalized left, top, right, bottom in the painting
type Spec = {
  id: string; name: string; image: string; pixels: [number, number];
  floors: Rect[]; blocks?: Rect[]; seats?: Rect[]; frontSeats?: Rect[]; layers?: Rect[];
  doors: { from: Spot[]; to: Portal['to'] }[]; things?: Thing[];
};
const H = 32, W = 48;
// Rooms painted bigger around the characters (see assemble).
const VIEW: Record<string, number> = { jardim: 1.5 };
const line = (axis: 'x' | 'y', fixed: number, start: number, end: number): Spot[] =>
  Array.from({ length: end - start + 1 }, (_, i) => axis === 'x' ? { x: fixed, y: start + i } : { x: start + i, y: fixed });
const names: Record<string, string> = {
  chegada: 'Chegada da Guilda', hall: 'Hall de boas-vindas', cinema: 'Cinema da Guilda',
  cozinha: 'Cozinha', taverna: 'Taverna e lareira', jogos: 'Jogos e música', banhos: 'Sala de banho', jardim: 'Jardim interno',
  enfermaria: 'Enfermaria',
};

function assemble(spec: Spec): MapDefinition {
  const view = VIEW[spec.id] ?? 1;
  const w = H * spec.pixels[0] / spec.pixels[1], x = (W - w) / 2;
  const grid = Array.from({ length: H }, () => Array.from({ length: W }, () => '#'));
  const paint = (rect: Rect, char: string) => {
    for (let row = 0; row < H; row++) for (let col = 0; col < W; col++) {
      const u = (col + .5 - x) / w, v = (row + .5) / H;
      if (u >= rect[0] && u <= rect[2] && v >= rect[1] && v <= rect[3]) grid[row][col] = char;
    }
  };
  for (const rect of spec.floors) paint(rect, '.');
  for (const rect of spec.blocks ?? []) paint(rect, '#');
  for (const rect of spec.seats ?? []) paint(rect, '^');
  for (const rect of spec.frontSeats ?? []) paint(rect, 'v');
  if (spec.id === 'cinema') {
    for (const u of [.115,.27,.55,.71]) for (const v of [.425,.55,.675]) {
      const col = Math.floor(x + u*w), row = Math.floor(v*H);
      grid[row][col] = '^';
      // Reach each armchair from its own aisle without walking through another chair.
      grid[row+1][col] = '.';
    }
  }
  const oldPortalBlocks: Record<string,Rect>={hall:[.79,.78,.96,.91],cinema:[.78,.76,.935,.935],taverna:[.035,.75,.21,.925],cozinha:[.80,.73,.96,.93],banhos:[.08,.68,.24,.88],jogos:[.07,.70,.24,.87],jardim:[.86,.15,.95,.27],enfermaria:[.76,.72,.88,.84]};
  paint(oldPortalBlocks[spec.id],'.');
  // Door corridors are explicit cells shared with the server; they never cross furniture.
  for (const door of spec.doors) for (const cell of door.from) grid[cell.y][cell.x] = '.';
  // Where each room's portal stands (layouts/furniture.ts).
  const [u,v] = PORTAL_AT[spec.id];
  // A reachable activation pad close to the independent portal, with no furniture/door overlap.
  const cells = grid.flatMap((row,y) => row.flatMap((c,x) => c === '.' && !spec.doors.some(d => d.from.some(p => p.x===x && p.y===y)) ? [{x,y}] : []));
  cells.sort((a,b) => Math.hypot(a.x-(x+u*w),a.y-v*H)-Math.hypot(b.x-(x+u*w),b.y-v*H));
  const pad = cells[0];
  const cinemaSeats = spec.id === 'cinema' ? [.115,.27,.55,.71].flatMap(u => [.425,.55,.675].map(v => ({
    x:Math.floor(x+u*w),y:Math.floor(v*H),area:{x:x+(u-.07)*w,y:(v-.065)*H,w:.14*w,h:.13*H},
  }))) : undefined;
  let seats = grid.flatMap((row,y) => row.flatMap((c,cx) => c==='^'||c==='v' ? [{id:`${spec.id}-${cx}-${y}`,x:cx,y,dir:(c==='^'?'up':'down') as 'up'|'down',anchor:{x:cx+.5,y:y+.7},area:{x:cx-.2,y:y-.4,w:1.4,h:1.6}}] : []));
  if(cinemaSeats) seats=cinemaSeats.map(c=>({...c,id:`cinema-${c.x}-${c.y}`,dir:'up' as const,anchor:{x:c.x+.5,y:c.y+.7}}));
  if(spec.id==='taverna') {
    for(const row of grid)for(let c=0;c<row.length;c++)if(row[c]==='^'||row[c]==='v')row[c]='.';
    const points:[number,number,'up'|'down'][]=[[.335,.55,'down'],[.665,.55,'down'],[.335,.72,'up'],[.665,.72,'up'],[.14,.32,'up'],[.24,.32,'up'],[.335,.32,'up']];
    seats=points.map(([u,v,dir],i)=>{const cx=Math.floor(x+u*w),y=Math.floor(v*H);grid[y][cx]=dir==='up'?'^':'v';return {id:`taverna-cadeira-${i}`,x:cx,y,dir,anchor:{x:x+u*w,y:(v+.012)*H},area:{x:x+(u-.045)*w,y:(v-.025)*H,w:.09*w,h:.075*H}};});
  }
  return {
    // The garden is painted bigger around the characters: the camera comes closer (VIEW) and everything
    // standing in it (characters, benches, portal) shrinks as much, so a character looks the same size
    // on screen in every room, and its steps take as long on screen.
    id: spec.id, name: spec.name, scale: 1.55/view, ...(view!==1?{view,movement:{walkMs:Math.round(STEP_MS*view),runMs:Math.round(RUN_MS*view)}}:{}), doorReach:2, grid: grid.map(row => row.join('')),
    painting: { src: `/taverna/${spec.id==='taverna'?'r05':['cinema','jardim'].includes(spec.id)?'r04':'r03'}/${spec.image}.png`, x, y: 0, w, h: H },
    teleport:pad, seats,
    decoration:[{src:'/taverna/r03/portal.png',x:x+u*w,y:v*H,w:4.3,h:6.6},
      ...(spec.id==='taverna' ? [
        ...[.335,.665].flatMap(u=>[
          {src:'/taverna/r05/cadeira-frente.png',x:x+u*w,y:.59*H,w:3,h:3.457},
          {src:'/taverna/r05/mesa.png',x:x+u*w,y:.715*H,w:4.5,h:4.5},
          {src:'/taverna/r05/cadeira-costas.png',x:x+u*w,y:.755*H,w:3,h:2.908},
        ]),
      ] : []),
    ],
    portals: spec.doors.map(door => ({ ...door, name: names[door.to.map] })),
    things: [...(spec.things ?? []),{id:`teleporte-${spec.id}`,kind:'teleporte',name:'Portal arcano',area:{x:pad.x,y:pad.y,w:1,h:1}}],
    // Each object is a separate render layer. Its front edge sorts against the avatar's feet.
    foreground: [], // Rectangular overlays disabled until transparent furniture sprites are ready.
  };
}

const specs: Spec[] = [
  {
    id: 'hall', name: names.hall, image: '02-hall', pixels: [1254, 1254],
    floors: [[.045,.30,.955,.91], [.47,.04,.56,.33], [.445,.89,.565,.96], [0,.59,.10,.69], [.90,.47,1,.57]],
    blocks: [[.05,.82,.15,.91], [.15,.84,.34,.91], [.34,.83,.41,.91], [.62,.84,.79,.91], [.79,.78,.96,.91]],
    seats: [[.17,.826,.31,.852], [.64,.826,.76,.852]],
    doors: [
      { from: line('y',30,23,25), to: { map:'chegada',x:21,y:18,dir:'down' } },
      { from: line('x',8,19,21), to: { map:'cinema',x:34,y:20,dir:'left' } },
      { from: line('x',39,15,17), to: { map:'cozinha',x:12,y:17,dir:'right' } },
      { from: line('y',1,23,25), to: { map:'jardim',x:12,y:28,dir:'up' } },
    ],
    things: [{ id:'livro-de-recados',kind:'mural',name:'Painel de recados',area:{x:11,y:7,w:9,h:3} }],
  },
  {
    id:'cinema',name:names.cinema,image:'01-cinema',pixels:[1106,1422],
    floors:[[.025,.28,.975,.955],[.025,.20,.15,.29],[.85,.20,.975,.29],[.91,.57,.98,.71]],
    blocks:[
      ...[.045,.20,.48,.64].flatMap(x => [.36,.485,.61].map(y => [x,y,x+.14,y+.105] as Rect)),
      [.78,.76,.935,.935],
    ],
    layers:[...[.045,.20,.48,.64].flatMap(x => [.36,.485,.61].map(y => [x,y,x+.14,y+.105] as Rect))],
    seats:[],
    doors:[{from:line('x',35,19,21),to:{map:'hall',x:10,y:20,dir:'right'}}],
    things:[{id:'tela-do-cinema',kind:'tela',name:'Tela do cinema',area:{x:15,y:8,w:18,h:2},
      // Taller than the painted screen (2.55:1): it runs over the lower frame so the 16:9 film is bigger.
      picture:{x:15.60,y:1.43,w:16.7,h:8.4}}],
  },
  {
    id:'cozinha',name:names.cozinha,image:'04-cozinha',pixels:[1183,1330],
    floors:[[.05,.315,.95,.93],[.025,.49,.12,.60],[.89,.49,.98,.60]],
    blocks:[[.31,.47,.69,.635],[.035,.765,.265,.915],[.80,.73,.96,.93]],
    // The crate of apples by the barrel (painted) is the fruit mission.
    things:[{id:'caixa-de-frutas',kind:'missao',name:'Caixa de frutas',quest:'/quests/fruta',action:'Missão da fruta',area:{x:13,y:24,w:6,h:7}}],
    doors:[
      {from:line('x',10,16,18),to:{map:'hall',x:37,y:16,dir:'left'}},
      {from:line('x',37,16,18),to:{map:'taverna',x:12,y:16,dir:'right'}},
    ],
  },
  {
    id:'taverna',name:names.taverna,image:'03-taverna',pixels:[1182,1330],
    // The back wall is solid: only the corridor to the door (between its stone jambs) leads through it.
    floors:[[.055,.29,.945,.93],[.39,.04,.50,.34],[.025,.44,.12,.57]],
    blocks:[[.035,.23,.435,.33],[.62,.18,.91,.28],[.28,.54,.39,.75],[.61,.54,.72,.75],[.035,.75,.21,.925],[.83,.78,.97,.93]],
    layers:[[.035,.19,.43,.325],[.28,.58,.395,.68],[.61,.58,.725,.68],
      [.30,.53,.37,.58],[.30,.68,.37,.75],[.63,.53,.70,.58],[.63,.68,.70,.75]],
    frontSeats:[[.30,.55,.37,.58],[.63,.55,.70,.58],[.11,.32,.17,.35],[.21,.32,.26,.35],[.30,.32,.36,.35]],
    seats:[[.30,.72,.37,.75],[.63,.72,.70,.75]],
    doors:[
      {from:line('x',10,15,17),to:{map:'cozinha',x:35,y:17,dir:'left'}},
      {from:line('y',1,21,22),to:{map:'jogos',x:20,y:28,dir:'up'}},
    ],
  },
  {
    id:'jogos',name:names.jogos,image:'06-jogos-musica',pixels:[1254,1254],
    // R09: a door at the top centre leads up to the infirmary; the lute moved to the right wall.
    floors:[[.055,.23,.945,.875],[0,.47,.13,.59],[.34,.84,.44,.96],[.44,.04,.56,.25]],
    blocks:[[.07,.14,.33,.36],[.86,.61,.95,.72],[.40,.46,.64,.70],[.64,.76,.92,.87],[.07,.70,.24,.87]],
    seats:[[.65,.744,.91,.773]],
    doors:[
      {from:line('x',8,16,18),to:{map:'jardim',x:43,y:25,dir:'left'}},
      {from:line('y',30,19,21),to:{map:'taverna',x:22,y:3,dir:'down'}},
      {from:line('y',1,23,25),to:{map:'enfermaria',x:23,y:27,dir:'up'}},
    ],
    things:[
      {id:'mesa-de-dados',kind:'dados',name:'Mesa de dados',area:{x:21,y:15,w:7,h:6}},
      {id:'alvo-de-dardos',kind:'dardos',name:'Alvo de dardos',area:{x:30,y:3,w:4,h:4}},
    ],
  },
  {
    id:'banhos',name:names.banhos,image:'05-banho',pixels:[1254,1254],
    floors:[[.06,.24,.94,.90],[.90,.45,.995,.62]],
    blocks:[[.07,.24,.415,.39],[.445,.25,.56,.36],[.75,.22,.90,.415],[.08,.68,.24,.88],[.81,.74,.93,.88]],
    doors:[{from:line('x',39,16,18),to:{map:'jardim',x:4,y:25,dir:'right'}}],
  },
  {
    // The R08 painting (2950 × 2132, same proportion) is a free lawn: only the fountain is painted on it.
    // Trees, benches, statues and shrubs are separate objects (layouts/furniture.ts).
    id:'jardim',name:names.jardim,image:'07-jardim',pixels:[2950,2132],
    // The opening in the middle of the right wall leads to the infirmary.
    floors:[[.04,.15,.96,.85],[0,.75,.10,.84],[.90,.75,1,.84],[.185,.82,.28,.96],[.90,.408,1,.502]],
    blocks:[[.405,.40,.59,.61]],
    seats:[],
    doors:[
      {from:line('x',2,24,26),to:{map:'banhos',x:37,y:17,dir:'left'}},
      {from:line('x',45,24,26),to:{map:'jogos',x:10,y:17,dir:'right'}},
      {from:line('x',45,13,15),to:{map:'enfermaria',x:10,y:16,dir:'right'}},
      {from:line('y',30,11,13),to:{map:'hall',x:24,y:3,dir:'down'}},
    ],
  },
  {
    // R09, above the games room: two beds and the potion cabinet against the back wall; an opening on the
    // left to the garden and a door at the bottom centre to the games room. The donation chair, the
    // bebeholder's crib and the portal are separate objects (layouts/furniture.ts).
    id:'enfermaria',name:names.enfermaria,image:'08-enfermaria',pixels:[1254,1254],
    floors:[[.07,.24,.93,.865],[0,.44,.10,.58],[.40,.85,.575,.94]],
    blocks:[[.04,.10,.47,.39],[.67,.08,.96,.335]],
    doors:[
      {from:line('x',8,15,17),to:{map:'jardim',x:43,y:14,dir:'left'}},
      {from:line('y',29,22,24),to:{map:'jogos',x:24,y:3,dir:'down'}},
    ],
  },
];

export const R02_MAPS: Record<string, MapDefinition> = arrangeFurniture(Object.fromEntries(specs.map(spec => [spec.id, assemble(spec)])));
