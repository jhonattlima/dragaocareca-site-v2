import assert from 'node:assert/strict';

const base = process.env.SITE_SMOKE_BASE_URL ?? 'http://127.0.0.1:4321';
const expectedSha = process.env.SITE_SMOKE_SHA;

async function get(path, options = {}) {
  return fetch(new URL(path, base), { signal: AbortSignal.timeout(10_000), ...options });
}

const health = await get('/api/health');
assert.equal(health.status, 200, 'unified health endpoint must return 200');
const release = await get('/.well-known/release.json');
assert.equal(release.status, 200, 'release identity must return 200');
if (expectedSha) assert.equal((await release.json()).sha, expectedSha, 'candidate release SHA must match');

for (const [path, marker] of [
  ['/', 'Dragão Careca'],
  ['/podcast', 'Dragão Careca'],
  ['/login', 'action="/auth/google"'],
]) {
  const response = await get(path);
  assert.equal(response.status, 200, `${path} must render successfully`);
  const html = await response.text();
  assert.ok(html.toLowerCase().includes(marker.toLowerCase()), `${path} must include expected page content`);
  if (path === '/' || path === '/login') {
    assert.match(html, /analytics\/script\.js/, `${path} must load Umami`);
  }
  if (path === '/login') assert.match(html, /action="\/auth\/telegram"/, 'login must retain Telegram sign-in');
}

const members = await get('/membros/', { redirect: 'manual' });
assert.ok([200, 301, 302, 303].includes(members.status), 'member entry must render or redirect to login');
if (members.status === 200) assert.match(await members.text(), /analytics\/script\.js/, 'Guild pages must load Umami');

for (const [path, expected] of [
  ['/auth/callback', '/login?erro=login'],
  ['/auth/telegram/callback', '/login?erro=telegram'],
]) {
  const response = await get(path, { redirect: 'manual' });
  assert.equal(response.status, 303, `${path} without OAuth state must be rejected safely`);
  assert.equal(response.headers.get('location'), expected, `${path} must return to the local login page`);
}

for (const path of ['/guild/salao-dragao.webp', '/wiki/guilda.svg', '/portal/tiamat-chibi-nota.png']) {
  const asset = await get(path);
  assert.equal(asset.status, 200, `${path} must load from the unified public directory`);
}

const guildAlias = await get('/guilda/ficha', { redirect: 'manual' });
assert.equal(guildAlias.status, 301, 'legacy Guild URL must redirect to the unified member route');
assert.equal(guildAlias.headers.get('location'), '/membros/ficha');

console.log(`Unified Site/Guild smoke passed${expectedSha ? ` for ${expectedSha}` : ''}.`);
