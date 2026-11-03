import type { Furniture, MapDefinition, Spot } from './map.ts';
import type { Dir } from './movement.ts';
const DIRS={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};

// Use the visible silhouette, or the solid footprint where a table has gaps between its legs.
export function boundary(o: Furniture, at: Spot) {
  let distance = Infinity, point = { x: o.x, y: o.y };
  let contours = o.contours;
  if (o.footprint) {
    const [left, top, right, bottom] = o.footprint;
    contours = [[{ x:left, y:top }, { x:right, y:top }, { x:right, y:bottom }, { x:left, y:bottom }]];
  }
  for (const contour of contours) for (let i = 0; i < contour.length; i++) {
    const a = contour[i], b = contour[(i + 1) % contour.length];
    const ax = o.x - o.w / 2 + a.x * o.w, ay = o.y - o.h + a.y * o.h;
    const dx = (b.x - a.x) * o.w, dy = (b.y - a.y) * o.h;
    const t = Math.max(0, Math.min(1, ((at.x - ax) * dx + (at.y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const p = { x: ax + t * dx, y: ay + t * dy }, d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d < distance) { distance = d; point = p; }
  }
  return { distance, point };
}

export function usable(map: Pick<MapDefinition, 'seats' | 'things'>, o: Furniture) {
  return !!map.seats?.some(s => s.objectId === o.id) || !!map.things?.some(t => t.id === o.thingId);
}

export function facing(o: Furniture, at: Spot & { dir: Dir }, reach = 2) {
  const b = boundary(o, at), d = DIRS[at.dir];
  return b.distance <= reach && (b.distance < .2 || ((b.point.x - at.x) * d.x + (b.point.y - at.y) * d.y) / b.distance >= .25);
}

// Mouse and touch share the same persistent two-click contract. Moving with keys cancels a queued use.
export class InteractionIntent {
  selected: string | null = null;
  queued: string | null = null;
  suppressed: string | null = null;
  click(id: string) {
    if (id === this.selected) { this.queued = id; return true; }
    this.selected = id; this.queued = null; this.suppressed = null; return false;
  }
  used(id: string | null) { this.suppressed = id; this.cancel(); }
  cancel() { this.selected = null; this.queued = null; }
}
