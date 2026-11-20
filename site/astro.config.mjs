// @ts-check
// The public site: home, episodes, characters, the Guild's showcase and the wiki. A separate app from the
// Guild (the repository root), with its own deploy (see Dockerfile here). What both apps use lives in
// ../compartilhado and is imported as @compartilhado/...
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import { loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import { sharedPublic } from '../compartilhado/public-files.mjs';

const loaded = loadEnv(process.env.NODE_ENV ?? 'development', fileURLToPath(new URL('.', import.meta.url)), '');
for (const [key, value] of Object.entries(loaded)) {
  if (process.env[key] === undefined) process.env[key] = value;
}

export default defineConfig({
  output: 'server',
  integrations: [sharedPublic],
  adapter: node({
    mode: 'standalone',
  }),
  devToolbar: { enabled: false },
  // The Guild's dev server keeps 4321 (npm run dev at the repository root).
  server: { port: 4322 },
  // HTTPS ends at the proxy (Dokploy's Traefik): trusting its X-Forwarded-Proto/Host keeps Astro.url on https.
  security: { allowedDomains: [{ protocol: 'https' }] },
  vite: {
    resolve: {
      alias: { '@compartilhado': fileURLToPath(new URL('../compartilhado', import.meta.url)) },
      // Files in compartilhado/ sit outside this folder: make them use this app's copy of Astro.
      dedupe: ['astro'],
    },
    // compartilhado/ (and, in a local checkout, the repository's node_modules) are outside this folder.
    server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  },
});
