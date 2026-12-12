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

test('a origem canônica ignora o GUILD_URL histórico e mantém o prefixo /membros', () => withEnv({ GUILD_URL: 'https://guilda.dragaocareca.com' }, () => {
  for (const host of ['dragaocareca.com', 'www.dragaocareca.com']) {
    assert.deepEqual(guildLinks(new URL(`https://${host}/login?next=%2Fmembros`)), { onGuild: false, guildBase: '/membros', guildLogin: '/login', siteBase: '' });
    assert.deepEqual(guildLinks(new URL(`https://${host}/membros`)), { onGuild: false, guildBase: '/membros', guildLogin: '/login', siteBase: '' });
  }
  assert.deepEqual(guildLinks(new URL('https://guilda.dragaocareca.com/ficha')), { onGuild: true, guildBase: '', guildLogin: '/login', siteBase: 'https://dragaocareca.com' });
}));

test('GUILD_URL igual à origem canônica também não remove o prefixo /membros', () => withEnv({ GUILD_URL: 'https://dragaocareca.com' }, () => {
  assert.deepEqual(guildLinks(new URL('https://dragaocareca.com/membros/ficha')), { onGuild: false, guildBase: '/membros', guildLogin: '/login', siteBase: '' });
}));

test('um host local explicitamente separado permanece disponível para prévias', () => withEnv({ GUILD_URL: 'http://guilda.localhost:4452' }, () => {
  assert.equal(guildLinks(new URL('http://localhost:4451/login')).guildLogin, 'http://guilda.localhost:4452/login');
  assert.equal(guildLinks(new URL('http://guilda.localhost:4452/membros')).onGuild, true);
}));

test('em desenvolvimento, guilda.localhost abre o app sem configurar nada', () => withEnv({}, () => {
  assert.equal(guildLinks(new URL('http://localhost:4321/')).guildBase, 'http://guilda.localhost:4321');
  // The public site is its own app, on the next port (npm run site:dev).
  assert.equal(guildLinks(new URL('http://guilda.localhost:4321/')).siteBase, 'http://localhost:4322');
}));
