import test from 'node:test';
import assert from 'node:assert/strict';
import { guildLinks } from '../../src/guild/host.ts';

const withEnv = (env, run) => {
  const saved = { GUILD_URL: process.env.GUILD_URL, SITE_URL: process.env.SITE_URL };
  Object.assign(process.env, env);
  for (const key of Object.keys(saved)) if (env[key] === undefined) delete process.env[key];
  try { run(); } finally { for (const [key, value] of Object.entries(saved)) value === undefined ? delete process.env[key] : (process.env[key] = value); }
};

test('a Guilda sempre usa a rota /membros no mesmo aplicativo e host', () => withEnv({}, () => {
  assert.deepEqual(guildLinks(new URL('http://127.0.0.1:4321/membros')), { onGuild: false, guildBase: '/membros', guildLogin: '/login', siteBase: '' });
  assert.deepEqual(guildLinks(new URL('https://guilda.dragaocareca.com/ficha')), { onGuild: false, guildBase: '/membros', guildLogin: '/login', siteBase: '' });
}));
