// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import node from '@astrojs/node';
import { loadEnv } from 'vite';

const loaded = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '');
for (const [key, value] of Object.entries(loaded)) {
  if (process.env[key] === undefined) process.env[key] = value;
}

export default defineConfig({
  output: 'server',
  integrations: [react()],
  adapter: node({
    mode: 'standalone',
  }),
  devToolbar: { enabled: false },
  // In production HTTPS ends at the proxy (Dokploy's Traefik), so the app itself receives http://.
  // Trusting the proxy's X-Forwarded-Proto/Host keeps Astro.url on https: form posts pass the origin
  // check, auth cookies stay secure and OAuth callbacks point at the right address.
  security: { allowedDomains: [{ protocol: 'https' }] },
  vite: { ssr: { external: ['@guilda/rules'] } },
});
