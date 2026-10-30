// Draws each V2 room's walking grid over its painting, to review collisions, doors and the portal:
// red = blocked, blue = door cells, cyan = portal pad, yellow outline = objects.
// Usage: node --experimental-strip-types scripts/taverna-hd/grid-review.mts <output folder>
import sharp from 'sharp';
import path from 'node:path';
import { V2_MAPS } from '../../taverna/shared/map.ts';
import { compileMap } from '../../taverna/shared/movement.ts';

const out = process.argv[2] ?? '.local-taverna/grid-review', S = 24;
for (const definition of Object.values(V2_MAPS)) {
  const map = compileMap(definition), art = map.painting;
  if (!art) continue;
  const W = 48 * S, H = 32 * S, rects: string[] = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 48; x++) {
    const door = map.portalAt(x, y), pad = map.teleport && map.teleport.x === x && map.teleport.y === y;
    const fill = pad ? 'rgba(0,255,255,.6)' : door ? 'rgba(40,90,255,.55)' : !map.walkable(x, y) ? 'rgba(255,0,0,.28)' : '';
    if (fill) rects.push(`<rect x="${x * S}" y="${y * S}" width="${S}" height="${S}" fill="${fill}"/>`);
  }
  for (const o of map.furniture ?? []) rects.push(`<rect x="${(o.x - o.w / 2) * S}" y="${(o.y - o.h) * S}" width="${o.w * S}" height="${o.h * S}" fill="none" stroke="yellow" stroke-width="2"/>`);
  const painting = await sharp(path.join('public', art.src)).resize(Math.round(art.w * S), Math.round(art.h * S), { fit: 'fill' }).png().toBuffer();
  const layers = [{ input: painting, left: Math.round(art.x * S), top: Math.round(art.y * S) },
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${rects.join('')}</svg>`), left: 0, top: 0 }];
  await sharp({ create: { width: W, height: H, channels: 3, background: '#111' } }).composite(layers).png().toFile(path.join(out, `${map.id}.png`));
  console.log(map.id);
}
