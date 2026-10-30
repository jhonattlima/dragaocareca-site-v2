// Provisional R18-format atlas for an R4 member whose pose sheets are only partly done (standing,
// walking, waving and sitting in the three views). Same frame contract as build-r18.py: 384 × 384 cells,
// density 2, feet on the 340 px baseline, the right profile mirrored to the left. The R4 sheets were
// drawn at slightly different scales, so every pose is scaled to the standing height (sitting poses use
// their view's standing scale). Expressions and body actions wait for the remaining R4 sheets.
// Usage: node scripts/taverna-hd/build-r4.mjs <folder with the poses of one character> <id>
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const [source, id] = process.argv.slice(2);
if (!source || !id) { console.error('Uso: node scripts/taverna-hd/build-r4.mjs <pasta das poses> <id>'); process.exit(1); }
const OUT = path.resolve('public/taverna/sprites'), W = 384, BASE = 340, DENSITY = 2, STANDING = 84 * DENSITY;
const GROUPS = { parado: 2, andar: 4, acenar: 3, sentar: 2 };
const VIEWS = { frente: 'frente', perfil: 'direita', costas: 'costas' };

async function load(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
// The background connected to the edges goes: transparent already, or a flat magenta key (one sheet).
function clearKey({ data, w, h }) {
  const seen = new Uint8Array(w * h), stack = [];
  const key = i => { const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; return data[i * 4 + 3] < 16 || (r > 170 && b > 170 && g < 90 && Math.abs(r - b) < 70); };
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop(); if (seen[i] || !key(i)) continue; seen[i] = 1; data[i * 4 + 3] = 0;
    const x = i % w; if (x > 0) stack.push(i - 1); if (x < w - 1) stack.push(i + 1); if (i >= w) stack.push(i - w); if (i < w * (h - 1)) stack.push(i + w);
  }
}
// Poses are cut at the transparent gaps between them (the spacing in the sheets is not uniform).
function split({ data, w, h }, count) {
  const cols = new Array(w).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 40) cols[x]++;
  let runs = [], start = -1;
  for (let x = 0; x <= w; x++) { const on = x < w && cols[x] > 0; if (on && start < 0) start = x; if (!on && start >= 0) { runs.push([start, x]); start = -1; } }
  while (runs.length > count) { let best = 0, gap = Infinity; for (let i = 0; i < runs.length - 1; i++) { const g = runs[i + 1][0] - runs[i][1]; if (g < gap) { gap = g; best = i; } } runs.splice(best, 2, [runs[best][0], runs[best + 1][1]]); }
  if (runs.length !== count) throw new Error(`esperava ${count} poses, achei ${runs.length}`);
  return runs.map(([x0, x1]) => {
    let top = h, bottom = 0, left = w, right = 0;
    for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (data[(y * w + x) * 4 + 3] > 40) { top = Math.min(top, y); bottom = Math.max(bottom, y + 1); left = Math.min(left, x); right = Math.max(right, x + 1); }
    return { left, top, width: right - left, height: bottom - top };
  });
}

const frames = {}, sources = [];
for (const [view, side] of Object.entries(VIEWS)) {
  const sheets = {};
  for (const group of Object.keys(GROUPS)) {
    const file = path.join(source, `${view}-${group}.png`), bytes = readFileSync(file);
    sources.push({ file: `${view}-${group}.png`, sha256: createHash('sha256').update(bytes).digest('hex') });
    const image = await load(file); clearKey(image);
    sheets[group] = { image, poses: split(image, GROUPS[group]) };
  }
  const standing = sheets.parado.poses[0].height;
  for (const [group, { image, poses }] of Object.entries(sheets)) {
    const raw = await sharp(image.data, { raw: { width: image.w, height: image.h, channels: 4 } }).png().toBuffer();
    for (const [i, pose] of poses.entries()) {
      // Walking and standing poses keep one height; waving and sitting keep the view's standing scale.
      const scale = STANDING / (group === 'andar' || group === 'parado' ? pose.height : standing);
      const width = Math.max(1, Math.round(pose.width * scale)), height = Math.max(1, Math.round(pose.height * scale));
      if (width > W - 4 || height > BASE - 2) throw new Error(`${view}-${group}-${i + 1} não cabe no quadro`);
      const cut = await sharp(raw).extract(pose).resize(width, height, { kernel: 'lanczos3' }).png().toBuffer();
      frames[`${side}-${group}-${i + 1}`] = { cut, x: Math.round(W / 2 - width / 2), y: BASE - height, width, height };
    }
  }
}
for (const [name, frame] of Object.entries(frames)) if (name.startsWith('direita-'))
  frames[name.replace('direita-', 'esquerda-')] = { ...frame, cut: await sharp(frame.cut).flop().png().toBuffer(), x: W - frame.x - frame.width, mirrored: true };

// Packed trimmed, in rows of a 2048 px atlas, as build-r18.py does.
const placements = []; let px = 0, py = 0, row = 0;
for (const [name, frame] of Object.entries(frames)) {
  if (px + frame.width + 2 > 2048) { px = 0; py += row + 2; row = 0; }
  placements.push({ name, frame, x: px, y: py }); px += frame.width + 2; row = Math.max(row, frame.height);
}
const name = `${id}-r18`, height = py + row + 2;
const data = { frames: {}, meta: { image: `${name}.png`, size: { w: 2048, h: height }, scale: '1', density: DENSITY, baseline: BASE, bodyHeight: STANDING / DENSITY, revision: 'r18', provisional: 'R4: parado, andar, acenar, sentar' } };
for (const { name: key, frame, x, y } of placements)
  data.frames[key] = { frame: { x, y, w: frame.width, h: frame.height }, rotated: false, trimmed: true, spriteSourceSize: { x: frame.x, y: frame.y, w: frame.width, h: frame.height }, sourceSize: { w: W, h: W } };
const aliases = { 'acenar-1': 'frente-acenar-2', 'acenar-2': 'frente-acenar-3', 'sentado-frente': 'frente-sentar-2', 'sentado-costas': 'costas-sentar-2', 'sentado-direita': 'direita-sentar-2', 'sentado-esquerda': 'esquerda-sentar-2' };
for (const side of ['frente', 'costas', 'direita', 'esquerda']) Object.assign(aliases, { [`${side}-parado`]: `${side}-parado-1`, [`${side}-passo-1`]: `${side}-andar-1`, [`${side}-passo-2`]: `${side}-andar-3` });
for (const [alias, target] of Object.entries(aliases)) data.frames[alias] = data.frames[target];
await sharp({ create: { width: 2048, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(placements.map(({ frame, x, y }) => ({ input: frame.cut, left: x, top: y }))).png({ compressionLevel: 9 }).toFile(path.join(OUT, `${name}.png`));
writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(data));
writeFileSync(path.join(OUT, `${name}-origem.json`), JSON.stringify({ character: id, revision: 'r18', provisional: true, sources, frames: Object.keys(frames).length, density: DENSITY, baseline: BASE, frame: [W, W], standingHeight: STANDING / DENSITY, mirroredLeft: true, originalsPreserved: true }, null, 2));
console.log('BUILT', name, Object.keys(frames).length, 'quadros');
