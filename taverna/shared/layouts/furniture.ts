import type { MapDefinition, Furniture, Thing } from '../map.ts';
import { GEOMETRY } from './furniture-geometry.ts';
import{ALDABONERO_SRC,ALDABONERO_GEOMETRY}from'./aldabonero-art.ts';
import{gardenFountain}from'../fountain.ts';

// The garden's statues: guild members who left, each with a line about where they went.
const STATUES: Record<string, { name: string; text: string }> = {
  lusa: { name: 'Lusa', text: 'Lusa, virou uma galinha escrota' },
  aurin: { name: 'Aurin', text: 'Aurin, infelizmente, faleceu' },
  aldabonero: { name: 'Aldabonero', text: 'Aldabonero, ninguém mais viu' },
  baldur: { name: 'Baldur', text: 'Baldur, guardando portões por aí' },
  kavartu: { name: 'Kavartu', text: 'Kavartu, está aí pelos corredores' },
};

// Things that open a mission of the site (its page, in a panel over the map), by the object they sit on.
const MISSIONS: Record<string, Omit<Thing, 'id' | 'area'>> = {
  'quadro-de-missoes': { kind: 'missao', name: 'Quadro de missões', quest: '/quests', action: 'Ver as missões' },
  'caixa-de-opinioes': { kind: 'missao', name: 'Caixinha de opiniões', quest: '/quests/filmao', action: 'Avaliar os filmes' },
  'cadeira-de-doacao': { kind: 'missao', name: 'Cadeira de doação', quest: '/quests/sangue', action: 'Doar sangue' },
  bebeholder: { kind: 'bebeholder', name: 'Bebeholder', action: 'Fazer carinho' },
};

// Where each room's portal (portal A, R09) stands: the middle of its base, as a fraction of the painting.
// Clear of the walls by about a cell, and on the floor above the bottom wall.
export const PORTAL_AT: Record<string, [number, number]> = {
  hall: [.877, .90], cinema: [.861, .91], cozinha: [.87, .91], taverna: [.17, .919], banhos: [.16, .89],
  jogos: [.161, .853], jardim: [.5, .205], enfermaria: [.819, .85],
};

export function arrangeFurniture(original: Record<string, MapDefinition>): Record<string, MapDefinition> {
  const result = { ...original };
  for (const id of ['hall', 'cinema', 'taverna', 'jardim', 'jogos', 'cozinha', 'banhos', 'enfermaria']) {
    const old = original[id], art = old.painting!, grid = old.grid.map(r => [...r]), objects: Furniture[] = [];
    const seats: NonNullable<MapDefinition['seats']> = ['cozinha','banhos'].includes(id) ? [...old.seats ?? []] : [];
    const fx = (u: number) => art.x + u * art.w;
    const floor = (l: number, t: number, r: number, b: number) => {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++)
        if (x + .5 >= fx(l) && x + .5 <= fx(r) && y + .5 >= t * 32 && y + .5 <= b * 32) grid[y][x] = '.';
    };
    if (id === 'hall') { floor(.15,.82,.34,.91); floor(.62,.82,.79,.91); }
    if (id === 'cinema') floor(.025,.30,.975,.75);
    if (id === 'taverna') { floor(.28,.52,.40,.83); floor(.61,.52,.73,.83); floor(.09,.31,.37,.37); }
    if (id === 'jogos') { floor(.40,.43,.65,.71); floor(.63,.73,.93,.875); }
    // Furniture keeps its size next to the characters, also in a room shown closer (map.view).
    const near = old.view ?? 1;
    const add = (name: string, src: string, u: number, v: number, size: number, thingId?: string) => {
      const w = size / near, geom = src===ALDABONERO_SRC?ALDABONERO_GEOMETRY:GEOMETRY[src], h = w * geom.bounds.h / geom.bounds.w;
      const obj: Furniture = { id: `${id}-${name}`, src, x: fx(u), y: v*32, w, h, depth: v*1024, ...geom, thingId };
      objects.push(obj); return obj;
    };
    const chair = (obj: Furniture, n: number, dir: 'up'|'down', hip = .58) => {
      const rearChair=obj.src.endsWith('/cadeira-costas.png');
      // Viewed from behind, the hips sit below the top rail; the backrest occludes the lower back.
      if(rearChair)hip=.42;
      if (dir === 'up' && !obj.src.endsWith('/banqueta.png')) obj.frontCut = rearChair ? .18 : .35;
      const x = Math.floor(obj.x+n*obj.w), y = Math.floor(obj.y-.5);
      seats.push({ id: `${obj.id}-seat-${n}`, objectId: obj.id, x, y, dir, rotatable:obj.src.endsWith('/banqueta.png'), depth: obj.depth+.1,
        anchor: { x: obj.x+n*obj.w, y: obj.y-obj.h+obj.h*hip },
        area: { x: obj.x-obj.w/2, y: obj.y-obj.h, w: obj.w, h: obj.h } });
    };
    if (id === 'cinema') for (const [i,u] of [.115,.27,.55,.71].entries())
      for (const [j,v] of [.465,.59,.715].entries()) chair(add(`chair-${i}-${j}`, '/taverna/r05/cadeira-costas.png', u,v,2.65),0,'up',.17);
    // A fourth row on the left, where the floor is free (the portal takes the right corner).
    if (id === 'cinema') for (const [i,u] of [.115,.27].entries()) chair(add(`chair-${i}-3`, '/taverna/r05/cadeira-costas.png', u,.84,2.65),0,'up',.17);
    // The opinion box in the front left corner takes notes on the films (the Filmão Careca mission).
    if (id === 'cinema') add('opinions', '/taverna/r09/caixa-opinioes.png', .0861, .947, 2.32, 'caixa-de-opinioes').shadow = true;
    if (id === 'taverna') {
      for (const [i,u] of [.335,.665].entries()) {
        chair(add(`chair-front-${i}`, '/taverna/r05/cadeira-frente.png', u,.635,2.5),0,'down',.60);
        const table = add(`table-${i}`, '/taverna/r05/mesa.png', u,.715,3.5);
        table.depth = (table.y-table.h*.5)*32; table.split = .5;
        table.footprint = [.06, .18, .94, .96];
        chair(add(`chair-back-${i}`, '/taverna/r05/cadeira-costas.png', u,.82,2.5),0,'up',.17);
      }
      for (const [i,u] of [.15,.24,.335].entries()) chair(add(`stool-${i}`, '/taverna/r07/banqueta.png',u,.355,1.65),0,'up',.31);
    }
    if (id === 'hall') for (const [i,u] of [.25,.69].entries()) {
      const o = add(`bench-${i}`, '/taverna/r06/banco-vermelho.png',u,.905,5.5);
      chair(o,-.23,'up',.22); chair(o,.23,'up',.22);
    }
    // The garden (R08) is a free lawn with loose objects, mirrored about the fountain: trees at the corners,
    // two benches facing down on the top line and two facing up on the bottom one, the five statues in a
    // pentagon around the fountain (Baldur, who guards gates, facing the Hall door) and shrubs along the
    // edges, which avatars walk through. Places are the base of each object on the painting, in its pixels.
    if (id === 'jardim') {
      const place = (name: string, art: string, x: number, y: number, size: number, thingId?: string) =>
        add(name, art==='estatua-aldabonero'?ALDABONERO_SRC:`/taverna/r08/${art}.png`, x/2950, y/2132, size, thingId);
      for (const [i,[art,x,y]] of ([['arvore-a',520,700],['arvore-b',2430,700],['arvore-b',500,1640],['arvore-a',2450,1640]] as const).entries())
        place(`tree-${i}`, art, x, y, art === 'arvore-a' ? 10.78 : 11.79).foot = .3; // only the trunk stands on the lawn
      for (const [i,[x,y]] of [[1105,590],[1845,590],[1105,1700],[1845,1700]].entries()) {
        const front = y < 1000, o = place(`bench-${i}`, front ? 'banco-frente' : 'banco-costas', x, y, front ? 5.22 : 4.82);
        chair(o,-.22,front ? 'down' : 'up',front ? .58 : .17); chair(o,.22,front ? 'down' : 'up',front ? .58 : .17);
      }
      for (const [name,x,y,size] of [['lusa',980,890,6.17],['aurin',1970,890,5.91],['aldabonero',930,1340,6.09],['kavartu',2020,1340,6.96],['baldur',1475,1610,6.3]] as const)
        place(`statue-${name}`, `estatua-${name}`, x, y, size, `estatua-${name}`);
      for (const [i,[art,x,y,size]] of ([['arbusto-flores',1475,560,4.07],['arbusto-flores',1475,1700,4.07],
        ['arbusto-verde',790,560,3.05],['arbusto-verde',2160,560,3.05],['arbusto-verde',860,1700,3.05],['arbusto-verde',2090,1700,3.05],
        ['arbusto-branco',340,850,2.91],['arbusto-branco',340,1240,2.91],['arbusto-branco',2610,850,2.91],['arbusto-branco',2610,1240,2.91]] as const).entries())
        place(`shrub-${i}`, art, x, y, size).solid = false;
    }
    // R09 paints the dice table and the sofa into the room; each is cut out of that painting, laid exactly
    // over itself, so avatars pass behind the table and sit behind the sofa's back. The mission board stands
    // against the back wall, right of the dartboard.
    if (id === 'jogos') {
      const table = add('dice','/taverna/r09/mesa-dados-pintada.png',.5207,.7065,7.809,'mesa-de-dados');
      table.depth = (table.y-table.h*.5)*32; table.split = .5;
      table.footprint = [.045, .10, .955, 1];
      const o = add('sofa','/taverna/r09/sofa-pintado.png',.7759,.8708,9.085);
      chair(o,-.22,'up',.20); chair(o,.22,'up',.20);
      add('board','/taverna/r09/quadro-missoes.png',.844,.30,3.73,'quadro-de-missoes').shadow = true;
    }
    // Infirmary: the donation chair between the second bed and the potion cabinet, the bebeholder's crib
    // under the basin by the right wall.
    if (id === 'enfermaria') {
      add('donation','/taverna/r09/cadeira-doacao.png',.55,.3875,5.2,'cadeira-de-doacao').shadow = true;
      const crib = add('crib','/taverna/r09/bebeholder.png',.875,.475,3.4,'bebeholder');
      crib.shadow = true; crib.foot = .75; // the whole crib stands on the floor, not just its legs
    }
    // Portals are solid usable objects, with an activation point on free floor beside them.
    const portal = old.decoration?.find(d => d.src.endsWith('/portal.png'));
    if (portal) {
      // Portal A: a stone arch whose veil of light moves (16 frames), wide enough for an avatar to stand in,
      // drawn flatter than the original art, as seen from above like the rest of the furniture.
      const src = '/taverna/r09/portal-a.png', geom = GEOMETRY[src], w = 4.37/near, h = w*geom.bounds.h/geom.bounds.w;
      objects.push({ id: `${id}-portal`, src, ...geom, w,h, x: portal.x, y: portal.y,
        depth: portal.y*32, thingId: `teleporte-${id}`, solid: true });
    }
    // An object blocks only where it stands on the floor: the lower part of its silhouette (its mask),
    // with a small foot radius around the avatar. Above that, avatars walk behind it (depth sorting
    // draws them behind), and the empty corners of its box are floor.
    const solidAt = (o: Furniture, px: number, py: number) => {
      if (o.solid === false) return false;
      const foot = o.foot ?? (o.h > o.w * 1.2 ? .3 : .5);
      const v = (py - (o.y - o.h)) / o.h, u = (px - (o.x - o.w / 2)) / o.w;
      // A table occupies a continuous area even where the gaps between its legs are transparent.
      const footprint = o.footprint;
      if (footprint && u >= footprint[0] && v >= footprint[1] && u <= footprint[2] && v <= footprint[3]) return true;
      if (v < 1 - foot || v > 1 || u < 0 || u >= 1) return false;
      return o.mask[Math.min(o.mask.length - 1, Math.floor(v * o.mask.length))]?.[Math.floor(u * o.mask[0].length)] === '1';
    };
    for (const o of objects) for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
      const px = x + .5, py = y + .7;
      if ([[0,0],[-.18,0],[.18,0],[0,-.18],[0,.18]].some(([dx,dy]) => solidAt(o, px+dx, py+dy))) grid[y][x] = '#';
    }
    for (const s of seats) grid[s.y][s.x] = '#';
    // A narrow gap at an object's edge can leave a one-cell floor pocket with no
    // entrance (e.g. beside the Jogos portal). It is not a valid place to walk or
    // restore an avatar. Keep door cells; never remove a connected floor area.
    for(let y=0;y<32;y++)for(let x=0;x<48;x++){
      if(grid[y][x]==='#'||old.portals.some(p=>p.from.some(c=>c.x===x&&c.y===y)))continue;
      if([[0,-1],[0,1],[-1,0],[1,0]].every(([dx,dy])=>!grid[y+dy]?.[x+dx]||grid[y+dy][x+dx]==='#'))grid[y][x]='#';
    }
    let teleport=old.teleport;
    const portalObject=objects.find(o=>o.id===`${id}-portal`);
    if(portalObject && teleport) {
      const candidates=[];
      for(let y=0;y<32;y++)for(let x=0;x<48;x++) {
        if(grid[y][x]==='#' || old.portals.some(p=>p.from.some(c=>c.x===x && c.y===y)))continue;
        const dx=Math.max(portalObject.x-portalObject.w/2-(x+.5),0,x+.5-portalObject.x-portalObject.w/2);
        const dy=Math.max(portalObject.y-portalObject.h-(y+.7),0,y+.7-portalObject.y);
        if(Math.hypot(dx,dy)<=1.5)candidates.push({x,y});
      }
      candidates.sort((a,b)=>Math.hypot(a.x-teleport!.x,a.y-teleport!.y)-Math.hypot(b.x-teleport!.x,b.y-teleport!.y));
      if(!candidates.length)throw new Error(`${id}: portal sem piso livre para interagir`);
      teleport=candidates[0];
    }
    const things=old.things?.map(t=>t.kind==='teleporte' && teleport ? {...t,area:{...teleport,w:1,h:1}} : t);
    // Each statue has its plaque: a click (or Space by it) shows the line under the name. A mission's
    // object opens its page; the bebeholder gets a cuddle. All are used from the floor in front.
    for (const o of objects) if (o.thingId && MISSIONS[o.thingId])
      things?.push({ id:o.thingId, ...MISSIONS[o.thingId], area:{ x:Math.floor(o.x-o.w/2), y:Math.floor(o.y)-1, w:Math.ceil(o.w), h:2 } });
    for (const o of objects) if (o.thingId?.startsWith('estatua-')) {
      const name = o.thingId.slice('estatua-'.length);
      things?.push({ id:o.thingId, kind:'estatua', name:`Estátua de ${STATUES[name].name}`, text:STATUES[name].text,
        area:{ x:Math.floor(o.x-o.w/2), y:Math.floor(o.y)-1, w:Math.ceil(o.w), h:2 } });
    }
    const painting = { ...art };
    if (id === 'jardim') painting.src = '/taverna/r08/07-jardim.png';
    if (id === 'hall') painting.src = '/taverna/r06/02-hall.png';
    if (id === 'cinema') painting.src = '/taverna/r06/01-cinema.png';
    if (id === 'jogos') painting.src = '/taverna/r09/06-jogos-musica-porta.png';
    if (id === 'enfermaria') painting.src = '/taverna/r09/08-enfermaria.png';
    if (id === 'taverna') painting.src = '/taverna/r07/03-taverna.png';
    result[id] = { ...old, painting, backgroundAnimations:id==='jardim'?[gardenFountain(painting)]:undefined, teleport, things, decoration: [], furniture: objects, seats, grid: grid.map(r => r.join('')) };
  }
  return result;
}
