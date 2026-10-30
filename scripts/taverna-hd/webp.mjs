// WebP copies of what the Taverna downloads, next to the PNG originals (which stay as the source):
// room paintings and furniture (r03 to r08) near-lossless, character atlases at quality 90 (side by side
// with the PNG the difference does not show; a third of the size). The R08 garden is painted at twice the
// pixels of the other rooms: near-lossless it weighs 6.4 MB, so it goes at quality 90 too (2.6 MB).
// Same pixel size, so atlas frames and furniture bounds keep working. The browser asks for the .webp
// (src/taverna/game.ts, webp()). Run again after changing any of those PNGs:
//   node scripts/taverna-hd/webp.mjs
import sharp from 'sharp';
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve('public/taverna');
let before = 0, after = 0;
const convert = async (file, options) => {
  const out = file.replace(/\.png$/, '.webp');
  await sharp(file).webp({ effort: 6, alphaQuality: 100, ...options }).toFile(out);
  before += statSync(file).size; after += statSync(out).size;
};
for (const folder of ['r03', 'r04', 'r05', 'r06', 'r07', 'r08'])
  for (const name of readdirSync(path.join(root, folder))) if (name.endsWith('.png')) await convert(path.join(root, folder, name),
    folder === 'r08' && name === '07-jardim.png' ? { quality: 90, smartSubsample: true } : { nearLossless: true, quality: 80 });
for (const name of readdirSync(path.join(root, 'sprites'))) if (/-r18\.png$/.test(name)) await convert(path.join(root, 'sprites', name), { quality: 90, smartSubsample: true });
console.log(`PNG ${(before / 1e6).toFixed(1)} MB → WebP ${(after / 1e6).toFixed(1)} MB`);
