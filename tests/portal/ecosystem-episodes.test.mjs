import test from 'node:test';
import assert from 'node:assert/strict';

// Deterministic public-contract fixture: never contacts production or admin routes.
process.env.EPISODES_API_BASE_URL = 'https://public-api.example/v1/public';
process.env.EPISODES_MEDIA_ORIGIN = 'https://media.example';
const originalFetch = globalThis.fetch;
const calls = [];
const row = { episodeId: 353, title: 'DC 353 - Quando fui tapeado!', summary: 'Resumo do episódio', pubDate: '2026-11-19T12:00:00Z', guests: [{ name: 'Ória', links: [{ label: 'Instagram', url: 'https://www.instagram.com/guest' }] }], audioUrl: null, coverUrl: 'https://media.example/canonical/custom-cover.jpeg', authors: [{ name: 'Bron' }], spotifyId: 'abc123', spotifyEmbedUrl: 'https://open.spotify.com/embed/episode/abc123', youtubeUrl: null, youtubeEmbedUrl: null, trailerUrl: null, downloadUrl: null, duration: null, explicit: 'no', citations: ['Uma referência'], musicCredits: [{ name: 'Música', links: [{ label: 'YouTube', url: 'https://www.youtube.com/watch?v=abc' }] }], coverCredits: [{ name: 'Artista', member: true }], pageUrl: 'https://dragaocareca.com/#/episode/353' };
globalThis.fetch = async (url) => {
  calls.push(String(url));
  if (String(url).endsWith('/episodes/354')) return new Response(JSON.stringify({ ...row, episodeId: 354, coverUrl: 'https://untrusted.example/image' }));
  if (String(url).endsWith('/episodes/355')) return new Response(null, { status: 404 });
  if (String(url).endsWith('/episodes/356')) return Response.json({ ...row, episodeId: 356, title: 'DC 10.5 - Bônus', coverUrl: null, audioUrl: null });
  if (String(url).endsWith('/episodes')) return Response.json([row]);
  if (String(url).endsWith('/episodes/353')) return Response.json(row);
  throw new Error(`Unexpected URL: ${url}`);
};
const { listEpisodes, getEpisode, remoteCover } = await import('../../compartilhado/episodes.ts');
const { legacyEpisodePath } = await import('../../site/src/lib/legacy-links.ts');

test('public catalog, detail and media keep backend IDs and canonical URLs', async () => {
  const list = await listEpisodes();
  assert.equal(list[0].id, 353);
  assert.equal(list[0].number, 353);
  assert.equal(list[0].audio, '');
  assert.equal(list[0].guests[0], 'Ória');
  const [first, second, cover] = await Promise.all([getEpisode(353), getEpisode(353), remoteCover(353)]);
  assert.deepEqual(first, second);
  assert.equal(cover, row.coverUrl);
  assert.equal(first.spotifyUrl, 'https://open.spotify.com/episode/abc123');
  assert.deepEqual(first.source.guests, row.guests);
  assert.deepEqual(first.source.musicCredits, row.musicCredits);
  assert.deepEqual(first.source.coverCredits, row.coverCredits);
  assert.deepEqual(first.source.citations, row.citations);
  assert.equal(calls.filter(url => url.endsWith('/episodes/353')).length, 1, 'coalesces concurrent detail and cover requests');
  assert.ok(calls.every(url => url.startsWith(process.env.EPISODES_API_BASE_URL)));
});

test('untrusted covers and missing/unpublished API episodes are not exposed', async () => {
  assert.equal(await remoteCover(354), null);
  assert.equal(await getEpisode(355), null);
  assert.equal(await getEpisode(-1), null);
  assert.equal(await remoteCover(NaN), null);
});

test('legacy feed/Telegram hash URLs map to new episode routes without external redirects', () => {
  assert.equal(legacyEpisodePath('#/episode/353'), '/podcast/353');
  assert.equal(legacyEpisodePath('#/episode/1/'), '/podcast/1');
  for (const value of ['#/episode/0', '#/episode/-1', '#/episode/1evil', '#/episode/https://evil.test', '#party']) assert.equal(legacyEpisodePath(value), null);
});

test('nullable media and fractional editorial numbers do not create guessed URLs or confuse API identity', async () => {
  const episode = await getEpisode(356);
  assert.equal(episode.id, 356);
  assert.equal(episode.number, 10.5);
  assert.equal(episode.audio, '');
  assert.equal(episode.cover, '/site/logo.webp');
  assert.equal(await remoteCover(356), null);
});

test.after(() => { globalThis.fetch = originalFetch; });
