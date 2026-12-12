import test from 'node:test';
import assert from 'node:assert/strict';
import { guildLinks } from '../../site/src/lib/host.ts';
import { readFile } from 'node:fs/promises';

const saved = process.env.GUILD_URL;
test('public site points Guild links at canonical member routes in production', () => {
  delete process.env.GUILD_URL;
  try {
    assert.equal(guildLinks(new URL('https://dragaocareca.com/')).guildBase, 'https://dragaocareca.com/membros');
    assert.equal(guildLinks(new URL('https://dragaocareca.com/')).guildLogin, 'https://dragaocareca.com/login?next=%2Fmembros');
  } finally {
    if (saved === undefined) delete process.env.GUILD_URL;
    else process.env.GUILD_URL = saved;
  }
});

test('Guild PWA remains scoped to /membros and cannot take over the public site', async () => {
  const manifest = JSON.parse(await readFile(new URL('../../public/app/guilda.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.start_url, '/membros/');
  assert.equal(manifest.scope, '/membros/');
  const worker = await readFile(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(worker, /self\.registration\.scope/);
  assert.match(worker, /guildPath\(path\)/);
});
