import test from 'node:test';
import assert from 'node:assert/strict';
import { guildLinks } from '../../src/guild/host.ts';

const withEnv = (env, run) => {
  const saved = { GUILD_URL: process.env.GUILD_URL, SITE_URL: process.env.SITE_URL };
  Object.assign(process.env, env);
  for (const key of Object.keys(saved)) if (env[key] === undefined) delete process.env[key];
  try { run(); } finally { for (const [key, value] of Object.entries(saved)) value === undefined ? delete process.env[key] : (process.env[key] = value); }
};

test('sem subdomínio configurado, a Guilda fica em /membros', () => withEnv({}, () => {
  assert.deepEqual(guildLinks(new URL('http://127.0.0.1:4321/membros')), { onGuild: false, guildBase: '/membros', guildLogin: '/login', siteBase: '' });
}));

test('em produção, o site aponta para guilda.dragaocareca.com e o app aponta de volta para o site', () => withEnv({ GUILD_URL: 'https://guilda.dragaocareca.com' }, () => {
  assert.deepEqual(guildLinks(new URL('https://dragaocareca.com/guilda')), { onGuild: false, guildBase: 'https://guilda.dragaocareca.com', guildLogin: 'https://guilda.dragaocareca.com/login', siteBase: '' });
  assert.deepEqual(guildLinks(new URL('https://guilda.dragaocareca.com/ficha')), { onGuild: true, guildBase: '', guildLogin: '/login', siteBase: 'https://dragaocareca.com' });
}));

test('em desenvolvimento, guilda.localhost abre o app sem configurar nada', () => withEnv({}, () => {
  assert.equal(guildLinks(new URL('http://localhost:4321/')).guildBase, 'http://guilda.localhost:4321');
  // The public site is its own app, on the next port (npm run site:dev).
  assert.equal(guildLinks(new URL('http://guilda.localhost:4321/')).siteBase, 'http://localhost:4322');
}));
