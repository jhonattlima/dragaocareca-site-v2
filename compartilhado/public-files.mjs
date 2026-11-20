// Static files both apps serve: the logo, the party art, the medals, the favicon. Astro reads one public/
// folder per app, so this integration adds compartilhado/public on top of it: `astro dev` serves the files
// from here and every build copies them next to the app's own. An app's own public/ wins on a clash.
import { createReadStream } from 'node:fs';
import { cp, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = {
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.json': 'application/json', '.css': 'text/css', '.js': 'text/javascript',
};

async function sharedFile(url = '/') {
  let path;
  try { path = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return null; }
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || file.split(sep).includes('..')) return null;
  const info = await stat(file).catch(() => null);
  return info?.isFile() ? { file, size: info.size } : null;
}

/** @type {import('astro').AstroIntegration} */
export const sharedPublic = {
  name: 'compartilhado-public',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        const found = await sharedFile(req.url);
        if (!found) return next();
        res.setHeader('Content-Type', TYPES[extname(found.file).toLowerCase()] ?? 'application/octet-stream');
        res.setHeader('Content-Length', String(found.size));
        res.setHeader('Cache-Control', 'no-cache');
        if (req.method === 'HEAD') return res.end();
        createReadStream(found.file).pipe(res);
      });
    },
    'astro:build:done': async ({ dir }) => {
      await cp(ROOT, fileURLToPath(dir), { recursive: true, force: false, errorOnExist: false });
    },
  },
};
