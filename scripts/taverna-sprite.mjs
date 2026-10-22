// Turns a character's poses (taverna/arte/<name>/*.png, one pose per image, see taverna/arte/README.md)
// into the sprite sheet the Taverna loads: public/taverna/sprites/<name>.png plus its Phaser atlas JSON.
// Cuts a flat background out, scales every pose by the same factor, stands them all on the same baseline
// and mirrors a missing side. Usage: npm run taverna:sprite -- <name>
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { projectRoot } from './pocketbase.mjs';
import { SHEETS } from '../taverna/shared/sprites.ts';

// Frames are drawn at twice the size they show on the map (32 × 48 world pixels, a tile and a half tall).
export const FRAME = { width: 64, height: 96, baseline: 92, figure: 84 };
export const WALK = ['frente', 'costas', 'direita', 'esquerda'].flatMap(side => ['parado', 'passo-1', 'passo-2'].map(pose => `${side}-${pose}`));
export const EXTRAS = ['acenar-1', 'acenar-2', 'sentado-frente', 'sentado-costas'];
const COLUMNS = 4;

// Pixels connected to the border with about the corners' color become transparent; images that already
// come with a transparent background keep it.
function cutBackground(data, width, height) {
  const at = (x, y) => (y * width + x) * 4;
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)];
  if (corners.every(i => data[i + 3] < 16)) return;
  const [r, g, b] = [0, 1, 2].map(c => Math.round(corners.reduce((sum, i) => sum + data[i + c], 0) / 4));
  const close = i => data[i + 3] > 0 && Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) < 90;
  const seen = new Uint8Array(width * height), queue = [];
  const push = (x, y) => { const n = y * width + x; if (!seen[n] && close(n * 4)) { seen[n] = 1; queue.push(n); } };
  for (let x = 0; x < width; x++) { push(x, 0); push(x, height - 1); }
  for (let y = 0; y < height; y++) { push(0, y); push(width - 1, y); }
  while (queue.length) {
    const n = queue.pop(), x = n % width, y = (n - x) / width;
    data[n * 4 + 3] = 0;
    if (x > 0) push(x - 1, y); if (x < width - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1); if (y < height - 1) push(x, y + 1);
  }
}

function bounds(data, width, height) {
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3] < 16) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  return right < 0 ? null : { left, top, width: right - left + 1, height: bottom - top + 1 };
}

async function readPose(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  cutBackground(data, info.width, info.height);
  const box = bounds(data, info.width, info.height);
  if (!box) throw new Error(`${path.basename(file)} ficou vazia depois de tirar o fundo.`);
  return { data, width: info.width, box };
}

// One pose in its frame: scaled by `scale`, feet on the baseline, head and body centered. Legs and arms
// swing from pose to pose, so only the upper part of the figure decides where its middle is.
async function placePose({ data, width, box }, scale) {
  const crop = Buffer.alloc(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) data.copy(crop, y * box.width * 4, ((box.top + y) * width + box.left) * 4, ((box.top + y) * width + box.left + box.width) * 4);
  const w = Math.max(1, Math.round(box.width * scale)), h = Math.max(1, Math.round(box.height * scale));
  const scaled = await sharp(crop, { raw: { width: box.width, height: box.height, channels: 4 } }).resize(w, h, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer();
  let mass = 0, sum = 0;
  for (let y = 0; y < Math.ceil(h * 0.55); y++) for (let x = 0; x < w; x++) { const a = scaled[(y * w + x) * 4 + 3]; mass += a; sum += a * x; }
  const left = Math.round(FRAME.width / 2 - (mass ? sum / mass : w / 2)), top = FRAME.baseline - h;
  const frame = Buffer.alloc(FRAME.width * FRAME.height * 4);
  let clipped = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = left + x, fy = top + y, from = (y * w + x) * 4;
    if (fx < 0 || fy < 0 || fx >= FRAME.width || fy >= FRAME.height) { clipped ||= scaled[from + 3] > 16; continue; }
    scaled.copy(frame, (fy * FRAME.width + fx) * 4, from, from + 4);
  }
  return { frame, clipped };
}

function mirror(frame) {
  const out = Buffer.alloc(frame.length);
  for (let y = 0; y < FRAME.height; y++) for (let x = 0; x < FRAME.width; x++) frame.copy(out, (y * FRAME.width + FRAME.width - 1 - x) * 4, (y * FRAME.width + x) * 4, (y * FRAME.width + x) * 4 + 4);
  return out;
}

export async function buildSheet(name, { source = path.join(projectRoot, 'taverna/arte', name), target = path.join(projectRoot, 'public/taverna/sprites') } = {}) {
  const file = frame => path.join(source, `${frame}.png`);
  if (!existsSync(file('frente-parado'))) throw new Error(`Falta ${path.relative(projectRoot, file('frente-parado'))}: é a pose que dá a escala das outras.`);
  const poses = new Map();
  for (const frame of [...WALK, ...EXTRAS]) if (existsSync(file(frame))) poses.set(frame, await readPose(file(frame)));
  const scale = FRAME.figure / poses.get('frente-parado').box.height;

  const frames = new Map(), notes = [];
  for (const [frame, pose] of poses) {
    const { frame: pixels, clipped } = await placePose(pose, scale);
    if (clipped) notes.push(`${frame}: maior que as outras poses, as pontas foram cortadas`);
    frames.set(frame, pixels);
  }
  for (const [side, other] of [['esquerda', 'direita'], ['direita', 'esquerda']]) for (const pose of ['parado', 'passo-1', 'passo-2']) {
    if (frames.has(`${side}-${pose}`) || !frames.has(`${other}-${pose}`)) continue;
    frames.set(`${side}-${pose}`, mirror(frames.get(`${other}-${pose}`)));
    notes.push(`${side}-${pose}: espelhada de ${other}-${pose}`);
  }
  const missing = WALK.filter(frame => !frames.has(frame));
  if (missing.length) throw new Error(`Faltam poses de movimento: ${missing.join(', ')}.`);

  const names = [...WALK, ...EXTRAS].filter(frame => frames.has(frame));
  const rows = Math.ceil(names.length / COLUMNS), sheet = { width: COLUMNS * FRAME.width, height: rows * FRAME.height };
  const pixels = Buffer.alloc(sheet.width * sheet.height * 4), atlas = { frames: {}, meta: { image: `${name}.png`, size: { w: sheet.width, h: sheet.height }, scale: '1' } };
  names.forEach((frame, index) => {
    const x = (index % COLUMNS) * FRAME.width, y = Math.floor(index / COLUMNS) * FRAME.height, source = frames.get(frame);
    for (let row = 0; row < FRAME.height; row++) source.copy(pixels, ((y + row) * sheet.width + x) * 4, row * FRAME.width * 4, (row + 1) * FRAME.width * 4);
    atlas.frames[frame] = { frame: { x, y, w: FRAME.width, h: FRAME.height }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: FRAME.width, h: FRAME.height }, sourceSize: { w: FRAME.width, h: FRAME.height } };
  });
  await mkdir(target, { recursive: true });
  await sharp(pixels, { raw: { width: sheet.width, height: sheet.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(target, `${name}.png`));
  await writeFile(path.join(target, `${name}.json`), JSON.stringify(atlas, null, 2) + '\n');
  return { frames: names, notes, extras: EXTRAS.filter(frame => !frames.has(frame)) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const name = process.argv[2] ?? '';
  if (!/^[a-z0-9-]+$/.test(name)) { console.error('Uso: npm run taverna:sprite -- <nome> (a pasta taverna/arte/<nome>, em minúsculas, sem espaços)'); process.exit(1); }
  try {
    const { frames, notes, extras } = await buildSheet(name);
    console.log(`Folha pronta: public/taverna/sprites/${name}.png (${frames.length} poses).`);
    for (const note of notes) console.log(`  · ${note}`);
    if (extras.length) console.log(`  · ainda sem os extras: ${extras.join(', ')}`);
    console.log(`Para ver no jogo: /membros/taverna?boneco=${name}`);
    if (!SHEETS.includes(name)) console.log(`Para o personagem ${name} andar com ela para todo mundo, acrescente '${name}' em taverna/shared/sprites.ts.`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
