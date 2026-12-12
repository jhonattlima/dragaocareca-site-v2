// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import node from '@astrojs/node';
import { loadEnv } from 'vite';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sharedPublic } from './compartilhado/public-files.mjs';

// The Guild app. The public site is its own Astro app in site/ with its own deploy; what both use lives
// in compartilhado/ and is imported as @compartilhado/...

// The old static mockups in public/rascunhos stay in the project for reference but are left out of every
// build, so a deploy never publishes them. Their page counterparts are closed in src/middleware.ts.
/** @type {import('astro').AstroIntegration} */
const leaveOutDrafts = {
  name: 'leave-out-drafts',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      await rm(new URL('rascunhos/', dir), { recursive: true, force: true });
    },
  },
};

const loaded = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '');
for (const [key, value] of Object.entries(loaded)) {
  if (process.env[key] === undefined) process.env[key] = value;
}

export default defineConfig({
  output: 'server',
  build: { assets: '_guild' },
  integrations: [react(), sharedPublic, leaveOutDrafts],
  adapter: node({
    mode: 'standalone',
  }),
  devToolbar: { enabled: false },
  // In production HTTPS ends at the proxy (Dokploy's Traefik), so the app itself receives http://.
  // Trusting the proxy's X-Forwarded-Proto/Host keeps Astro.url on https: form posts pass the origin
  // check, auth cookies stay secure and OAuth callbacks point at the right address.
  security: { allowedDomains: [{ protocol: 'https' }] },
  vite: {
    resolve: { alias: { '@compartilhado': fileURLToPath(new URL('./compartilhado', import.meta.url)) } },
    ssr: { external: ['@guilda/rules'] },
  },
});
