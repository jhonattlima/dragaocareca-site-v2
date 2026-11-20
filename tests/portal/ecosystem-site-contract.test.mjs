import test from 'node:test';
import assert from 'node:assert/strict';

process.env.EPISODES_API_BASE_URL = 'https://public.example/v1/public';
const originalFetch = globalThis.fetch;
const responses = {
  about: { title: 'Nome vindo da API', description: 'Descrição canônica' },
  contact: { email: 'contato@example.test', characterSheetsBaseUrl: 'https://ficha.example/#' },
  'site-config': { email: 'config@example.test', characterSheetsBaseUrl: 'https://ficha.example/#', supportersUrl: 'https://support.example/config', maxEpisodesPerPage: 7, transitionTimeMs: 1234, disqus: { shortName: 'configured-comments' } },
  social: { spotify: 'https://listen.example/show', twitter: 'https://social.example/x', applePodcasts: 'https://listen.example/apple', instagram: 'javascript:alert(1)' },
  contacts: { authors: [{ name: 'Autora', character: null, contacts: { instagram: 'https://social.example/author' } }] },
  supporters: { supportUrl: 'https://support.example/current', supporters: ['Apoiadora'] },
};
const calls = [];
globalThis.fetch = async url => {
  calls.push(String(url));
  assert.ok(String(url).startsWith(process.env.EPISODES_API_BASE_URL));
  return Response.json(responses[String(url).split('/').at(-1)]);
};
const { publicSite } = await import('../../site/src/lib/public-site.ts');
const { decodeEpisode, safeHttpUrl } = await import('../../compartilhado/public-api.ts');

test('site consumes server configuration/contact/social/supporters without static destination overrides', async () => {
  const [first, second] = await Promise.all([publicSite(), publicSite()]);
  assert.deepEqual(first, second);
  assert.equal(first.about.title, responses.about.title);
  assert.equal(first.email, responses.contact.email);
  assert.equal(first.supportersUrl, responses.supporters.supportUrl);
  assert.equal(first.config.maxEpisodesPerPage, 7);
  assert.equal(first.config.disqus.shortName, 'configured-comments');
  assert.deepEqual(first.contacts, responses.contacts.authors);
  assert.deepEqual(first.supporters, ['Apoiadora']);
  assert.equal(first.platforms.find(item => item.key === 'x').url, responses.social.twitter);
  assert.equal(first.platforms.find(item => item.key === 'apple').url, responses.social.applePodcasts);
  assert.ok(!first.platforms.some(item => item.key === 'instagram'));
  assert.equal(calls.length, 6, 'one request per endpoint across concurrent consumers');
});
test('malformed DTOs and unsafe links fail locally without inventing server fields', () => {
  assert.throws(() => decodeEpisode({ episodeId: 1, title: 'incomplete' }, true), /contract/);
  for (const value of ['javascript:alert(1)', 'data:text/html,evil', 'https://user:password@example.test', null]) assert.equal(safeHttpUrl(value), null);
});
test('invalid refreshed config retains the last API value, never a hardcoded substitute', async () => {
  const now = Date.now;
  const original = responses['site-config'];
  try {
    const future = now() + 61_000;
    Date.now = () => future;
    responses['site-config'] = { ...original, maxEpisodesPerPage: 'invalid' };
    const site = await publicSite();
    assert.equal(site.config.maxEpisodesPerPage, 7);
    assert.equal(site.config.disqus.shortName, original.disqus.shortName);
  } finally { Date.now = now; responses['site-config'] = original; }
});
test.after(() => { globalThis.fetch = originalFetch; });
