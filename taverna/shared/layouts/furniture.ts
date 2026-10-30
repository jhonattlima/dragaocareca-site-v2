import type { MapDefinition, Furniture } from '../map.ts';
import { GEOMETRY } from './furniture-geometry.ts';

export function arrangeFurniture(original: Record<string, MapDefinition>): Record<string, MapDefinition> {
  const result = { ...original };
  for (const id of ['hall', 'cinema', 'taverna', 'jardim', 'jogos', 'cozinha', 'banhos']) {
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
    if (id === 'jardim') { floor(.445,.18,.555,.275); floor(.55,.71,.67,.80); }
    if (id === 'jogos') { floor(.40,.43,.65,.71); floor(.63,.73,.93,.875); }
    // Furniture keeps its size next to the characters, also in a room shown closer (map.view).
    const near = old.view ?? 1;
    const add = (name: string, src: string, u: number, v: number, size: number, thingId?: string) => {
      const w = size / near, geom = GEOMETRY[src], h = w * geom.bounds.h / geom.bounds.w;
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
    if (id === 'taverna') {
      for (const [i,u] of [.335,.665].entries()) {
        chair(add(`chair-front-${i}`, '/taverna/r05/cadeira-frente.png', u,.635,2.5),0,'down',.60);
        const table = add(`table-${i}`, '/taverna/r05/mesa.png', u,.715,3.5);
        table.depth = (table.y-table.h*.5)*32; table.split = .5;
        chair(add(`chair-back-${i}`, '/taverna/r05/cadeira-costas.png', u,.82,2.5),0,'up',.17);
      }
      for (const [i,u] of [.15,.24,.335].entries()) chair(add(`stool-${i}`, '/taverna/r07/banqueta.png',u,.355,1.65),0,'up',.31);
    }
    if (id === 'hall') for (const [i,u] of [.25,.69].entries()) {
      const o = add(`bench-${i}`, '/taverna/r06/banco-vermelho.png',u,.905,5.5);
      chair(o,-.23,'up',.22); chair(o,.23,'up',.22);
    }
    if (id === 'jardim') for (const [i,v] of [.275,.775].entries()) {
      const o = add(`bench-${i}`, i === 0 ? '/taverna/r04/banco-jardim.png' : '/taverna/r07/banco-jardim-costas.png',.50,v,5.2);
      chair(o,-.22,i === 0 ? 'down' : 'up', i === 0 ? .58 : .17);
      chair(o,.22,i === 0 ? 'down' : 'up', i === 0 ? .58 : .17);
    }
    if (id === 'jogos') {
      const table = add('dice','/taverna/r06/mesa-dados.png',.52,.70,7,'mesa-de-dados');
      table.depth = (table.y-table.h*.5)*32; table.split = .5;
      const o = add('sofa','/taverna/r06/sofa.png',.77,.87,7);
      chair(o,-.22,'up',.20); chair(o,.22,'up',.20);
    }
    // Portals are solid usable objects, with an activation point on free floor beside them.
    const portal = old.decoration?.find(d => d.src.endsWith('/portal.png'));
    if (portal) {
      // The size of the room's furniture, and inside the painted walls (about 6.5% of the painting on
      // each side, 9% at the bottom) so it never overlaps one.
      const geom = GEOMETRY['/taverna/r07/portal.png'], w = 3.7/near, h = w*geom.bounds.h/geom.bounds.w, wall = art.w*.065;
      objects.push({ id: `${id}-portal`, src: '/taverna/r07/portal.png', ...geom, w,h,
        x: Math.max(art.x+wall+w/2,Math.min(art.x+art.w-wall-w/2,portal.x)), y: Math.min(portal.y, art.y+art.h*.91),
        depth: portal.y*32, thingId: `teleporte-${id}`, solid: true });
    }
    // An object blocks only where it stands on the floor: the lower part of its silhouette (its mask),
    // with a small foot radius around the avatar. Above that, avatars walk behind it (depth sorting
    // draws them behind), and the empty corners of its box are floor.
    const solidAt = (o: Furniture, px: number, py: number) => {
      const foot = o.h > o.w * 1.2 ? .3 : .5;
      const v = (py - (o.y - o.h)) / o.h, u = (px - (o.x - o.w / 2)) / o.w;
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
    const painting = { ...art };
    if (id === 'hall') painting.src = '/taverna/r06/02-hall.png';
    if (id === 'cinema') painting.src = '/taverna/r06/01-cinema.png';
    if (id === 'jogos') painting.src = '/taverna/r06/06-jogos-musica.png';
    if (id === 'taverna') painting.src = '/taverna/r07/03-taverna.png';
    result[id] = { ...old, painting, teleport, things, decoration: [], furniture: objects, seats, grid: grid.map(r => r.join('')) };
  }
  return result;
}
