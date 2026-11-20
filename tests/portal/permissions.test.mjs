// Existing isolated fixtures do not import the real member roster.
process.env.DC_SUPPORT_IMPORT='0';
import test from 'node:test';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:net';
import { createServer as createHttpServer, get as httpGet } from 'node:http';
import PocketBase, { BaseAuthStore } from 'pocketbase';
import { binaryPath, backendArgs, projectRoot } from '../../scripts/pocketbase.mjs';
import { readLegacyEntries, importLegacyEntries } from '../../scripts/import-top5.mjs';
import { readTicket } from '../../taverna/shared/ticket.ts';

const execute = promisify(execFile);
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/N+8AAAAASUVORK5CYII=', 'base64');
const games = Array.from({ length: 5 }, (_, i) => ({ id: `catalog:${i}`, name: `Jogo ${i}`, platforms: ['PC'], source: 'catalog' }));
const client = url => { const pb = new PocketBase(url, new BaseAuthStore()); pb.autoCancellation(false); return pb; };
async function freePort() { const server = createServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port; }
async function ready(url, process) {
  for (let n = 0; n < 100; n++) {
    if (process.exitCode !== null) throw new Error('Servidor de teste encerrou antes de ficar pronto.');
    try { if ((await fetch(url, { signal: AbortSignal.timeout(500) })).ok) return; } catch { /* starting */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Servidor de teste não respondeu.');
}
async function stop(process) {
  if (!process || process.exitCode !== null) return;
  const finished = new Promise(resolve => process.once('exit', resolve));
  process.kill('SIGTERM');
  await finished;
}

test('PocketBase: permissões, persistência, imagens e integração Astro', { timeout: 60000 }, async t => {
  const directory = await mkdtemp(path.join(tmpdir(), 'guilda-pocketbase-test-'));
  const password = randomBytes(32).toString('hex');
  const tavernaSecret = randomBytes(32).toString('base64url');
  const port = await freePort(), appPort = await freePort(), sitePort = await freePort();
  const backend = `http://127.0.0.1:${port}`, site = `http://127.0.0.1:${appPort}`, publicSite = `http://127.0.0.1:${sitePort}`;
  let pocketbase, astro, siteApp, provider;
  const logs = [];
  // Stands in for oauth.telegram.org: one-time codes bound to a PKCE challenge, ID tokens with the phone claim.
  const telegramCodes = new Map();
  const jwt = claims => ['{"alg":"RS256"}', JSON.stringify(claims)].map(part => Buffer.from(part).toString('base64url')).join('.') + '.assinatura';
  const telegram = createHttpServer(async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    const params = new URLSearchParams(body), grant = telegramCodes.get(params.get('code'));
    telegramCodes.delete(params.get('code'));
    const authorized = req.headers.authorization === `Basic ${Buffer.from('tg-client:tg-secret').toString('base64')}`;
    const verified = grant && createHash('sha256').update(params.get('code_verifier') ?? '').digest('base64url') === grant.challenge && params.get('redirect_uri') === grant.redirect;
    res.writeHead(req.url === '/token' && authorized && verified ? 200 : 400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(authorized && verified ? { access_token: 'x', token_type: 'Bearer', expires_in: 3600, id_token: jwt(grant.claims) } : { error: 'invalid_grant' }));
  });
  await new Promise(resolve => telegram.listen(0, '127.0.0.1', resolve));
  const telegramUrl = `http://127.0.0.1:${telegram.address().port}`;
  t.after(() => new Promise(resolve => telegram.close(resolve)));
  // Stands in for api.themoviedb.org: one known film (with Brazilian streaming) and nothing for any other title.
  const tmdbHits = [];
  const tmdb = createHttpServer((req, res) => {
    const url = new URL(req.url, 'http://tmdb');
    tmdbHits.push(url.pathname + (url.searchParams.get('api_key') === 'tmdb-test-key' ? '' : ' (sem chave)'));
    const reply = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (url.pathname === '/search/movie') return reply(200, { results: url.searchParams.get('query') === 'Próximo filme' ? [{ id: 4242, release_date: '2001-05-01' }] : [] });
    if (url.pathname === '/movie/4242') return reply(200, { id: 4242, title: 'Próximo filme', overview: 'Sinopse do TMDB.', runtime: 123, genres: [{ name: 'Aventura' }], poster_path: '/cartaz.jpg', backdrop_path: '/fundo.jpg',
      credits: { crew: [{ job: 'Director', name: 'Diretora' }], cast: [{ name: 'Atriz' }] }, 'watch/providers': { results: { BR: { link: 'https://www.themoviedb.org/movie/4242/watch', flatrate: [{ provider_name: 'Streaming', logo_path: '/logo.png' }] } } } });
    reply(404, { status_message: 'not found' });
  });
  await new Promise(resolve => tmdb.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => tmdb.close(resolve)));
  t.after(async () => { await stop(siteApp); await stop(astro); await stop(pocketbase); if (provider) await new Promise(resolve => provider.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  await execute(binaryPath, ['superuser', 'create', 'tests@example.test', password, '--dir', directory, ...backendArgs]);
  pocketbase = spawn(binaryPath, ['serve', `--http=127.0.0.1:${port}`, '--dir', directory, ...backendArgs, '--hooksWatch=false', '--dev'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TAVERNA_MASTER_ID: '', DC_OTP_DEV_LOG: 'true', TELEGRAM_CLIENT_ID: 'tg-client', TELEGRAM_CLIENT_SECRET: 'tg-secret', TELEGRAM_OAUTH_URL: telegramUrl, TMDB_API_KEY: 'tmdb-test-key', DC_TMDB_URL: `http://127.0.0.1:${tmdb.address().port}` } });
  pocketbase.stdout.on('data', data => logs.push(String(data)));
  pocketbase.stderr.on('data', data => logs.push(String(data)));
  await ready(backend + '/api/health', pocketbase);
  const root = client(backend), anonymous = client(backend);
  await root.collection('_superusers').authWithPassword('tests@example.test', password);
  await root.collections.update('dc_profiles', { passwordAuth: { enabled: true, identityFields: ['email'] } });
  const identities = [];
  for (const role of ['admin', 'guilder', 'guilder', 'teleouvinte', 'pending']) {
    const i = identities.length;
    identities.push(await root.collection('dc_profiles').create({ ...(i===0?{id:'master000000001',tavern_master:true}:{}), email: `member${i}@example.test`, password, passwordConfirm: password, verified: true, display_name: `Membro ${i}`, slug: `membro-${i}`, role, status: 'active' }));
  }
  const users = await Promise.all(identities.map(async record => { const pb = client(backend); await pb.collection('dc_profiles').authWithPassword(record.email, password); return pb; }));
  const [admin, a, b, listener, pending] = users;
  let film, entry, review;
  await t.test('perfis públicos não expõem e-mail nem campos privados e pendentes não são publicados', async () => {
    const profiles = await anonymous.collection('dc_members_public').getFullList();
    assert.equal(profiles.length, 5);
    assert.ok(profiles.some(p=>p.character_name==='Opicutim'||p.display_name==='Opicutim'));
    assert.ok(profiles.every(p=>!('phone' in p)));
    const op=await root.collection('dc_profiles').getFirstListItem('tavern_character = \"opicutim\"');
    assert.equal(op.role,'teleouvinte');assert.equal(op.account_linked,false);
    assert.equal((await root.collection('dc_support_periods').getFullList({filter:`profile_id=\"${op.id}\"`})).length,0);
    assert.ok(profiles.every(p => !('email' in p) && !('status' in p) && !('verified' in p) && !('account_linked' in p)));
    assert.equal((await anonymous.collection('dc_profiles').getFullList()).length, 0);
  });
  await t.test('membro só lê seu cadastro e não promove a própria conta', async () => {
    assert.equal((await a.collection('dc_profiles').getFullList()).length, 1);
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { role: 'admin' }));
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { tavern_master: true }));
    await assert.rejects(admin.collection('dc_profiles').update(identities[0].id, { tavern_master: false }));
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { support_months: 99 }));
    await a.collection('dc_profiles').update(identities[1].id, { bio: 'Aventureiro da Guilda' });
  });
  await t.test('personagem é exclusivo da conta, só admin atribui e o nome não pode usurpar outro visual', async()=>{
    await admin.collection('dc_profiles').update(identities[1].id,{tavern_character:'oria'});
    await admin.collection('dc_profiles').update(identities[2].id,{tavern_character:'galdrim'});
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id,{tavern_character:'bron'}));
    await assert.rejects(admin.collection('dc_profiles').update(identities[2].id,{tavern_character:'oria'}));
    await assert.rejects(admin.collection('dc_profiles').update(identities[2].id,{tavern_character:'vico'}));
    await a.collection('dc_profiles').update(identities[1].id,{character_name:'Bron'});
    assert.equal((await a.collection('dc_profiles').getOne(identities[1].id)).tavern_character,'oria');
    await a.collection('dc_profiles').update(identities[1].id,{character_name:''});
    await assert.rejects(anonymous.collection('dc_profiles').create({email:'forged@example.test',password,passwordConfirm:password,display_name:'Bron',slug:'fake-bron',tavern_character:'bron',role:'guilder',status:'active'}));
    assert.ok((await anonymous.collection('dc_members_public').getFullList()).every(p=>!('tavern_character' in p) && !('tavern_master' in p)));
  });
  await t.test('pré-cadastro por administrador cria uma conta e não altera o próprio acesso', async () => {
    const invitation = await admin.collection('dc_profiles').create({ email: 'invited@example.test', display_name: 'Convidado', slug: 'convidado', tavern_character:'troah', role: 'guilder', status: 'active', password, passwordConfirm: password });
    assert.equal(invitation.account_linked, false);
    await assert.rejects(admin.collection('dc_profiles').update(identities[0].id, { status: 'blocked' }));
  });
  await t.test('períodos de apoio ficam privados e o tempo acumulado é atualizado', async () => {
    await admin.collection('dc_support_periods').create({ profile_id: identities[1].id, start_date: '2025-01-01', end_date: '2025-08-31', notes: 'Privado' });
    await admin.collection('dc_support_periods').create({ profile_id: identities[1].id, start_date: '2026-01-01', end_date: '2026-06-30' });
    assert.equal((await b.collection('dc_support_periods').getFullList()).length, 0);
    assert.equal((await anonymous.collection('dc_members_public').getOne(identities[1].id)).support_months, 14);
    const movable = await admin.collection('dc_support_periods').create({ profile_id: identities[2].id, start_date: '2024-01-01', end_date: '2024-01-31' });
    assert.equal((await anonymous.collection('dc_members_public').getOne(identities[2].id)).support_months, 1);
    await admin.collection('dc_support_periods').update(movable.id, { profile_id: identities[3].id });
    assert.equal((await anonymous.collection('dc_members_public').getOne(identities[2].id)).support_months, 0);
    assert.equal((await anonymous.collection('dc_members_public').getOne(identities[3].id)).support_months, 1);
    await assert.rejects(a.collection('dc_support_periods').create({ profile_id: identities[1].id, start_date: '2026-01-01' }));
    await assert.rejects(admin.collection('dc_support_periods').create({ profile_id: identities[1].id, start_date: '2026-02-30' }));
  });
  await t.test('Top 5 exige membro aprovado e valida cinco jogos distintos', async () => {
    await assert.rejects(anonymous.collection('dc_entries').create({ name: 'Visitante', games }));
    await assert.rejects(pending.collection('dc_entries').create({ owner: identities[4].id, name: 'Pendente', games }));
    await assert.rejects(a.collection('dc_entries').create({ owner: identities[2].id, name: 'Outro membro', games }));
    await assert.rejects(a.collection('dc_entries').create({ owner: identities[1].id, name: 'Membro', games: games.slice(0, 4) }));
    await assert.rejects(a.collection('dc_entries').create({ owner: identities[1].id, name: 'Membro', games: [games[0], ...games.slice(0, 4)] }));
    entry = await a.collection('dc_entries').create({ owner: identities[1].id, name: 'Meu Top 5', games, photo: new File([png], 'foto.png', { type: 'image/png' }) });
    assert.equal((await anonymous.collection('dc_entries').getFullList()).length, 1);
    // Direct API writes must not break the site with untyped optional metadata.
    await a.collection('dc_entries').create({ owner: identities[1].id, name: 'Lista da API direta', games: games.map(game => ({ ...game, platforms: { invalid: true }, genres: 'inválido', year: { invalid: true } })) });
    await assert.rejects(b.collection('dc_entries').update(entry.id, { name: 'Alteração indevida' }));
    await assert.rejects(b.collection('dc_entries').delete(entry.id));
  });
  await t.test('missões e jogos em stand-by recusam novas entregas e preservam o histórico', async () => {
    for (const key of ['quem-e-quem','campanhas','ficha','top5','musica-troah','formas-bron']) await assert.rejects(a.send(`/api/dc/quests/${key}`,{method:'POST',body:{answers:[]}}));
    for (const key of ['trivia','quem-disse']) {
      await assert.rejects(a.send(`/api/dc/games/${key}`,{method:'GET'}));
      await assert.rejects(a.send(`/api/dc/games/${key}`,{method:'POST',body:{}}));
    }
    await root.collection('dc_quest_log').create({profile_id:identities[1].id,quest:'historico-teste',xp:75,score:1,total:1,answers:[]});
    await root.collection('dc_profiles').update(identities[1].id,{xp:75});
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id,{xp:999}));
    await assert.rejects(a.collection('dc_quest_log').create({profile_id:identities[1].id,quest:'ficha',xp:30}));
    assert.equal((await b.collection('dc_quest_log').getFullList()).length,0);
    assert.equal((await anonymous.collection('dc_quest_log').getFullList()).length,0);
    const scores = await a.send('/api/dc/rankings?key=xp&mode=week',{method:'GET'});
    assert.equal(scores.scores[identities[1].id],75);
    const historic=await a.send('/api/dc/rankings?key=xp&mode=custom&start=2000-01-01&end=2000-01-02',{method:'GET'});
    assert.deepEqual(historic.scores,{});
    await assert.rejects(anonymous.send('/api/dc/rankings?key=xp',{method:'GET'}));
    await assert.rejects(a.send('/api/dc/rankings?key=xp&mode=custom&start=2026-02-30&end=2026-03-01',{method:'GET'}));
  });
  await t.test('Guilder avalia de 0 a 10 em meios, sem duplicatas nem edições alheias', async () => {
    film = await admin.collection('dc_films').create({ title: 'Filme de teste', slug: 'filme-teste', year: 2000, poster: new File([png], 'cartaz.png', { type: 'image/png' }) });
    await admin.collection('dc_film_sessions').create({ film_id: film.id, watch_deadline: '2099-01-01', status: 'em_andamento' });
    review = await a.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[1].id, rating: 0, comment: 'Minha nota' });
    await assert.rejects(a.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[1].id, rating: 5 }));
    for (const rating of [-0.5, 10.5, 4.04, 4.25]) await assert.rejects(b.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[2].id, rating }));
    await assert.rejects(b.collection('dc_film_reviews').update(review.id, { rating: 5 }));
    await assert.rejects(listener.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[3].id, rating: 5 }));
  });
  await t.test('Filmão: conversa presa ao momento do filme, escrita só pelos hooks, e dados do TMDB', async () => {
    const call = (pb, route, body) => fetch(backend + route, body
      ? { method: 'POST', headers: { Authorization: pb.authStore.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { headers: { Authorization: pb.authStore.token } }).then(async r => ({ status: r.status, data: await r.json() }));
    const room = '/api/dc/filmao/proximo-filme';
    const soon = await admin.collection('dc_films').create({ title: 'Próximo filme', slug: 'proximo-filme', year: 2001, runtime: 100 });
    const session = await admin.collection('dc_film_sessions').create({ film_id: soon.id, selected_by: identities[2].id, watch_deadline: '2099-01-01', status: 'proximo', pitch: 'Assistam sem trailer!' });
    assert.equal((await fetch(backend + '/api/dc/filmao')).status, 401);
    const shelf = await call(a, '/api/dc/filmao');
    assert.equal(shelf.status, 200);
    const item = shelf.data.films.find(f => f.slug === 'proximo-filme');
    assert.equal(item.pitch, 'Assistam sem trailer!'); assert.equal(item.picker.name, 'Membro 2'); assert.ok(!('email' in item.picker));
    // TMDB fills the gaps (poster, synopsis, streaming) while the team's runtime wins; a film TMDB does not know is left alone.
    assert.equal(item.poster, 'https://image.tmdb.org/t/p/w500/cartaz.jpg'); assert.equal(item.synopsis, 'Sinopse do TMDB.'); assert.equal(item.runtime, 100);
    assert.deepEqual(item.watch.providers.stream, [{ name: 'Streaming', logo: 'https://image.tmdb.org/t/p/w92/logo.png' }]);
    assert.ok(tmdbHits.every(hit => !hit.includes('sem chave')));
    assert.equal(shelf.data.films.find(f => f.slug === 'filme-teste').watch, null);
    const lookups = tmdbHits.length;
    await call(a, '/api/dc/filmao');
    assert.equal(tmdbHits.length, lookups, 'TMDB não é consultado de novo enquanto os dados estão frescos (ou logo depois de uma falha)');

    // Cartaz never closes conversation; pending accounts still read only.
    assert.equal((await call(admin, room, { action: 'say', body: 'Aos 10 minutos…', phase: 'durante', moment: 10 })).status, 200);
    assert.equal((await call(a, room, { action: 'say', body: 'Expectativa alta!', phase: 'antes' })).status, 200);
    assert.equal((await call(pending, room)).status, 200);
    assert.equal((await call(pending, room, { action: 'say', body: 'Oi', phase: 'antes' })).status, 403);
    assert.equal((await a.collection('dc_film_talk').getFullList()).length, 0);
    await assert.rejects(a.collection('dc_film_talk').create({ film_id: soon.id, profile_id: identities[1].id, body: 'Direto', phase: 'antes' }));
    await assert.rejects(a.collection('dc_film_watchers').create({ film_id: soon.id, profile_id: identities[1].id, minute: 5 }));

    await admin.collection('dc_film_sessions').update(session.id, { status: 'em_andamento' });
    let state = (await call(b, room, { action: 'say', body: 'Que cena aos 40!', phase: 'durante', moment: 40 })).data;
    const scene = state.messages.find(m => m.body === 'Que cena aos 40!');
    assert.equal(scene.moment, 40); assert.equal(scene.guilder, true);
    assert.equal(state.me.minute, 40, 'falar de uma cena move o marcador de quem falou');
    // A reply is at least as far into the film as what it answers; a Teleouvinte's message carries no Guilder seal.
    state = (await call(listener, room, { action: 'say', body: 'Respondendo', phase: 'antes', reply_to: scene.id })).data;
    const reply = state.messages.find(m => m.body === 'Respondendo');
    assert.equal(reply.phase, 'durante'); assert.equal(reply.moment, 40); assert.equal(reply.reply, scene.id); assert.equal(reply.guilder, false);
    assert.equal((await call(b, room, { action: 'say', body: 'De novo, rápido', phase: 'antes' })).status, 400, 'intervalo mínimo entre mensagens');
    assert.equal((await call(a, room, { action: 'say', body: 'x'.repeat(601), phase: 'antes' })).status, 400);
    // Reactions toggle per member; only known ones.
    state = (await call(a, room, { action: 'react', id: scene.id, emoji: '🍿' })).data;
    assert.deepEqual(state.messages.find(m => m.id === scene.id).reactions, { '🍿': 1 }); assert.deepEqual(state.messages.find(m => m.id === scene.id).picked, ['🍿']);
    state = (await call(a, room, { action: 'react', id: scene.id, emoji: '🍿' })).data;
    assert.deepEqual(state.messages.find(m => m.id === scene.id).reactions, {});
    assert.equal((await call(a, room, { action: 'react', id: scene.id, emoji: '💩' })).status, 400);
    // Only the author or an admin removes; a removed message with replies stays as an empty placeholder.
    assert.equal((await call(a, room, { action: 'remove', id: scene.id })).status, 403);
    state = (await call(admin, room, { action: 'remove', id: scene.id })).data;
    const gone = state.messages.find(m => m.id === scene.id);
    assert.equal(gone.removed, true); assert.equal(gone.body, '');
    // The bookmark is clamped to the film; polling with the current version answers "nothing new".
    state = (await call(a, room, { action: 'progress', minute: 999, finished: false })).data;
    assert.equal(state.me.minute, 100);
    assert.equal((await call(a, `${room}?v=${encodeURIComponent(state.version)}`)).data.same, true);
    await call(a, room, { action: 'seen' });
    await new Promise(resolve=>setTimeout(resolve,4100));
    await call(admin, room, { action: 'say', body: 'Novidade depois da visita', phase: 'depois' });
    assert.equal((await call(a, '/api/dc/filmao')).data.films.find(f => f.slug === 'proximo-filme').fresh, 1);
    assert.equal((await call(a, '/api/dc/filmao/nao-existe')).status, 404);
  });
  astro = spawn(process.execPath, [path.join(process.env.PORTAL_TEST_DIST || path.join(projectRoot,'dist'),'server/entry.mjs')], { cwd: projectRoot, env: { ...process.env, HOST: '127.0.0.1', PORT: String(appPort), SITE_URL: publicSite, POCKETBASE_URL: backend, PORTAL_ENABLED: 'true', TAVERNA_MASTER_ID: '', TAVERNA_SECRET: tavernaSecret, TAVERNA_URL: 'https://taverna.example.test/', TAVERNA_ALLOW: `${identities[1].id}, ${identities[2].id}` }, stdio: ['ignore', 'pipe', 'pipe'] });
  astro.stderr.on('data', data => logs.push(String(data)));
  await ready(site + '/api/entries', astro);
  const request = (path, pb, options = {}) => fetch(site + path, { redirect: 'manual', ...options, headers: { origin: site, ...(pb ? { cookie: `dc_auth=${pb.authStore.token}` } : {}), ...options.headers } });
  // The public site is its own app (site/): it runs beside the Guild and reads the roster from the Guild's public route.
  siteApp = spawn(process.execPath, [path.join(process.env.PORTAL_TEST_SITE_DIST || path.join(projectRoot,'site','dist'),'server/entry.mjs')], { cwd: projectRoot, env: { ...process.env, HOST: '127.0.0.1', PORT: String(sitePort), GUILD_URL: site }, stdio: ['ignore', 'pipe', 'pipe'] });
  siteApp.stderr.on('data', data => logs.push(String(data)));
  await ready(publicSite + '/api/health', siteApp);
  const visit = (path, pb) => fetch(publicSite + path, { redirect: 'manual', headers: pb ? { cookie: `dc_auth=${pb.authStore.token}` } : {} });
  await t.test('todos os nove personagens do carrossel abrem fichas locais, inclusive as silhuetas', async () => {
    const home = await (await visit('/')).text();
    for (const slug of ['bron','troah','kavartu','tiamat','aldabonero','baldur','lusa','galdrim','aurin']) {
      assert.match(home, new RegExp(`href="/personagens/${slug}"`));
      const page = await visit(`/personagens/${slug}`);
      assert.equal(page.status, 200);
      assert.match(await page.text(), /Interpretado por/);
    }
    assert.match(home, /galdrim-coming-soon\.png/);
    assert.match(home, /aurin-coming-soon\.png/);
    assert.match(home, /data-party-carousel/);
  });
  const form = data => { const f = new FormData(); for (const [key, value] of Object.entries(data)) f.set(key, value); return f; };
  await t.test('Astro consulta o backend e mantém sessões de dois usuários separadas', async () => {
    // The public pages are the site's own app; the Guild sends them there. Shared Top 5 lists stay in the Guild.
    for (const route of ['/', '/podcast', '/guilda']) {
      assert.equal((await visit(route)).status, 200, route);
      const moved = await request(route);
      assert.equal(moved.status, 302, route); assert.equal(moved.headers.get('location'), `${publicSite}${route}`, route);
    }
    const shared = await request(`/t/${entry.id}`);
    assert.equal(shared.status, 200);
    assert.match(shared.headers.get('cache-control'), /private, no-store/);
    assert.match(shared.headers.get('vary'), /Cookie/);
    // The members' app is its own area: every page needs a login and the public site only links to its door.
    for (const route of ['/membros', '/membros/ficha', '/membros/ficha/editar', '/membros/aventureiros', '/membros/filmao', '/membros/top5', '/membros/medalhas', '/membros/feitos', '/membros/rankings', '/membros/quests', '/membros/quests/fruta', '/membros/notificacoes', '/membros/tavernav2', '/membros/mesas', '/membros/episodios']) {
      const closed = await request(route);
      assert.equal(closed.status, 302, route); assert.equal(closed.headers.get('location'), `/login?next=${encodeURIComponent(route)}`);
      const open = await request(route, a);
      assert.equal(open.status, 200, route); assert.match(open.headers.get('cache-control'), /private, no-store/);
      assert.match(await open.text(), /Salão da Guilda/);
    }
    for (const [old, moved] of [['/perfil', '/membros/ficha'], ['/perfil/membro-1', '/membros/aventureiros/membro-1'], ['/filmaocareca', '/membros/filmao'], ['/top5', '/membros/top5'], ['/medalhas', '/membros/medalhas'], ['/feitos', '/membros/feitos']]) {
      const result = await request(old);
      assert.equal(result.status, 301, old); assert.equal(new URL(result.headers.get('location'), site).pathname, moved);
    }
    const guild = await (await visit('/guilda')).text();
    assert.doesNotMatch(guild, /href="\/(filmaocareca|top5|medalhas|feitos|perfil)/); assert.ok(guild.includes(`href="${site}/login"`));
    // The site's Guild page lists members through the Guild's public route, which sends only what the page shows.
    assert.match(guild, /Membro 1/);
    const roster = await (await request('/api/public/members')).json();
    assert.ok(roster.length > 0);
    for (const person of roster) assert.deepEqual(Object.keys(person).sort(), ['avatar_url', 'character_name', 'display_name', 'is_host', 'role_name', 'support_months']);
    // The public site never reflects a login: even signed in, it only offers the door.
    for (const route of ['/', '/guilda', '/podcast']) {
      const html = await (await visit(route, a)).text();
      assert.ok(html.includes(`class="sh-login" href="${site}/login"`), route); assert.doesNotMatch(html, /Abrir o Salão|Bem-vindo de volta|href="\/membros/, route);
    }
    // The door stands on its own, without the site's header and menu.
    const door = await (await request('/login')).text();
    assert.doesNotMatch(door, /class="sh[ "]/); assert.match(door, /class="gate-bar"/);
    // The admin lives inside the app: the old addresses move there, and only active admins get in.
    for (const old of ['/admin', '/admin/portal']) {
      const moved = await request(old);
      assert.equal(moved.status, 301, old); assert.equal(moved.headers.get('location'), '/membros/admin', old);
    }
    assert.equal((await request('/membros/admin')).headers.get('location'), `/login?next=${encodeURIComponent('/membros/admin')}`);
    const someone = identities[1].id, someFilm = (await admin.collection('dc_films').getFullList())[0]?.id ?? 'novo', someFeat = (await admin.collection('dc_achievements').getFullList())[0]?.id ?? 'novo';
    for (const route of ['/membros/admin', '/membros/admin/membros', '/membros/admin/membros/novo', `/membros/admin/membros/${someone}`, `/membros/admin/membros/${someone}?aba=apoios`, `/membros/admin/membros/${someone}?aba=feitos`, '/membros/admin/apoios', '/membros/admin/feitos', '/membros/admin/feitos?aba=concedidos', `/membros/admin/feitos/${someFeat}`, '/membros/admin/feitos/novo', '/membros/admin/filmao', '/membros/admin/filmao?aba=avaliacoes', `/membros/admin/filmao/${someFilm}`, `/membros/admin/filmao/${someFilm}?aba=sessao`, '/membros/admin/filmao/novo', '/membros/admin/top5', '/membros/admin/historico']) {
      const denied = await request(route, listener);
      assert.equal(denied.status, 403, route);
      const page = await denied.text();
      assert.match(page, /Área da equipe/, route); assert.doesNotMatch(page, /data-ad-form|data-ad-item|member\d@example/, route);
      const open = await request(route, admin);
      assert.equal(open.status, 200, route); assert.match(open.headers.get('cache-control'), /private, no-store/, route);
      assert.match(await open.text(), /ad-menu-item/, route);
    }
    assert.match(await (await request(`/membros/admin/membros/${someone}`, admin)).text(), /Membro 1|Membro 2/);
    assert.equal((await request('/membros/admin/membros/aaaaaaaaaaaaaaa', admin)).status, 404);
    const [first, second] = await Promise.all([request('/membros/ficha', a), request('/membros/ficha', b)]);
    assert.match(await first.text(), /Membro 1/); assert.match(await second.text(), /Membro 2/);
    const directory = await (await request('/membros/aventureiros?q=Membro+2', a)).text();
    assert.match(directory, /Membros da Guilda/); assert.match(directory, /Membro 2/); assert.match(directory, /1 membro encontrado/);
    // Rankings include mission XP and each distinct film already rated by this account.
    const ranks = await (await request('/membros/rankings', a)).text();
    assert.doesNotMatch(ranks,/name="(?:feitos|apoio)_(?:mode|start|end)"/);
    const fruitPage=await (await request('/membros/quests/fruta',b)).text();
    assert.match(fruitPage,/type="file"/);assert.match(fruitPage,/name="shared"/);assert.match(fruitPage,/5 XP/);
    const remindersPage=await (await request('/membros/notificacoes',b)).text();assert.match(remindersPage,/10h e às 19h/);
    assert.match(ranks, /Rankings da Guilda/); const earned=(await a.collection('dc_quest_log').getFullList()).reduce((sum,row)=>sum+row.xp,0);assert.ok(earned>=85);assert.match(ranks,new RegExp(`${earned} XP`)); assert.match(ranks, /href="\/membros\/top5"/);
    assert.match(await (await request('/membros/rankings', b)).text(), /Você ainda não aparece neste quadro/);
  });
  await t.test('a wiki abre em /wiki e lista os lugares do atlas', async () => {
    assert.match(await (await visit('/')).text(), /href="\/wiki"/);
    for (const route of ['/wiki', '/wiki/continente', '/wiki/continente-gelado', '/wiki/podquest', '/wiki/lugares/guilda-do-dragao-careca']) {
      const page = await visit(route);
      assert.equal(page.status, 200, route);
      const html = await page.text();
      assert.match(html, /Explorar lugares/, route);
      assert.match(html, /Verídia/, route);
      assert.match(html, /Nivária/, route);
      assert.match(html, /Ferreiro/, route);
    }
    const world = await (await visit('/wiki')).text();
    assert.match(world, /href="\/wiki\/continente"/);
    assert.match(world, /href="\/wiki\/continente-gelado"/);
    assert.match(world, /href="\/wiki\/podquest\?local=Ferreiro"/);
    const city = await (await visit('/wiki/podquest')).text();
    assert.match(city, /guilda-v2\.webp/);
    const hall = await (await visit('/wiki/lugares/guilda-do-dragao-careca')).text();
    assert.match(hall, /guilda-v2\.webp/);
    // The hall's doors lead into the Guild app, on its own address.
    assert.ok(hall.includes(`href="${site}/quests"`));
    assert.ok(hall.includes(`href="${site}/filmao"`));
    assert.match(hall, /href="\/wiki\/contos\/uma-noite-na-guilda" target="_blank"/);
    const tale = await (await visit('/wiki/contos/uma-noite-na-guilda')).text();
    assert.match(tale, /Onde isso aconteceu\?/);
    assert.match(tale, /href="\/wiki\/podquest\?local=Guilda%20do%20Drag%C3%A3o%20Careca"/);
  });
  await t.test('o app Guilda DC só é instalável pelo host da Guilda', async () => {
    const onHost = (host, route) => new Promise((resolve, reject) => httpGet({ host: '127.0.0.1', port: appPort, path: route, headers: { host } }, res => { let body = ''; res.on('data', chunk => body += chunk); res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body })); }).on('error', reject));
    const door = await onHost(`guilda.localhost:${appPort}`, '/login');
    assert.equal(door.status, 200);
    // On its own host the admin answers at /admin, behind the same door.
    assert.equal((await onHost(`guilda.localhost:${appPort}`, '/admin')).status, 302);
    assert.equal((await onHost(`guilda.localhost:${appPort}`, '/admin/portal')).status, 301);
    assert.match(door.body, /rel="manifest" href="\/app\/guilda\.webmanifest"/); assert.match(door.body, /apple-touch-icon/); assert.match(door.body, /class="gate-install"/);
    // Without its own host the Guild is a plain section of the site: nothing to install.
    for (const route of ['/login', '/']) assert.doesNotMatch(await (await request(route)).text(), /rel="manifest"|class="gate-install"/, route);
    const manifest = JSON.parse((await onHost(`guilda.localhost:${appPort}`, '/app/guilda.webmanifest')).body);
    assert.deepEqual([manifest.name, manifest.start_url, manifest.scope, manifest.display], ['Guilda DC', '/', '/', 'standalone']);
    for (const icon of manifest.icons) assert.equal((await request(icon.src)).status, 200, icon.src);
    const worker = await onHost(`guilda.localhost:${appPort}`, '/sw.js');
    assert.equal(worker.status, 200); assert.match(worker.type, /javascript/);
    assert.doesNotMatch(worker.body, /\/api\/|\/auth\//, 'pages, APIs and auth are never cached');
  });
  await t.test('Taverna: só membros recebem o ingresso assinado e abrem a página', async () => {
    const outside = await request('/api/taverna/ticket');
    assert.equal(outside.status, 401);
    assert.equal(outside.headers.get('cache-control'), 'private, no-store');
    const issued = await request('/api/taverna/ticket', a);
    assert.equal(issued.status, 200);
    assert.equal(issued.headers.get('cache-control'), 'private, no-store');
    const { ticket, server } = await issued.json();
    assert.equal(server, 'https://taverna.example.test');
    const traveler = readTicket(ticket, tavernaSecret);
    assert.deepEqual([traveler?.id, traveler?.name], [identities[1].id, 'Membro 1']);
    assert.equal(traveler.characterId,'oria');assert.notEqual(traveler.canPreview,true);
    assert.equal(readTicket(ticket, randomBytes(32).toString('base64url')), null, 'outro segredo não confere');
    const { ticket: other } = await (await request('/api/taverna/ticket', b)).json();
    assert.equal(readTicket(other, tavernaSecret)?.id, identities[2].id);
    const closed = await request('/api/taverna/ticket', admin);
    assert.equal(closed.status,403,'conta sem personagem vinculado não entra, mesmo sendo administrador');
    assert.match((await closed.json()).error,/personagem/);
    assert.equal((await request('/membros/taverna')).status, 302);
    const page = await request('/membros/taverna', a);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<astro-island[^>]+TavernaApp/);
  });
  await t.test('administração mostra vínculos, bloqueia membros e não libera teste a outro administrador',async()=>{
    assert.equal((await request('/membros/admin/personagens',a)).status,403);
    const page=await request('/membros/admin/personagens',admin);assert.equal(page.status,200);
    const html=await page.text();assert.match(html,/Personagens da Taverna/);assert.match(html,/Testar todos os personagens/);
    const original=await root.collection('dc_profiles').getOne(identities[1].id);
    await root.collection('dc_profiles').update(identities[1].id,{role:'admin'});
    try {await assert.rejects(a.collection('dc_profiles').update(identities[1].id,{tavern_character:'bron'}));const issued=await (await request('/api/taverna/ticket',a)).json();assert.equal(issued.canPreview,false);assert.notEqual(readTicket(issued.ticket,tavernaSecret).canPreview,true);assert.doesNotMatch(await (await request('/membros/admin/personagens',a)).text(),/Testar todos os personagens/);}
    finally {await root.collection('dc_profiles').update(identities[1].id,{role:original.role});}
  });
  await t.test('segundo administrador autorizado usa seletor e edita vínculos sem variável de ambiente',async()=>{
    const old=await root.collection('dc_profiles').getOne(identities[2].id);
    await root.collection('dc_profiles').update(old.id,{role:'admin',tavern_master:true});
    try {
      const issued=await (await request('/api/taverna/ticket',b)).json();assert.equal(issued.canPreview,true);assert.equal(readTicket(issued.ticket,tavernaSecret).canPreview,true);
      assert.match(await (await request('/membros/admin/personagens',b)).text(),/Testar todos os personagens/);
      await b.collection('dc_profiles').update(old.id,{tavern_character:'molina'});
      await b.collection('dc_profiles').update(old.id,{display_name:'Nome novo de Rodrigo'});
      assert.equal((await (await request('/api/taverna/ticket',b)).json()).canPreview,true);
      await assert.rejects(b.collection('dc_profiles').update(identities[1].id,{tavern_master:true}));
      await root.collection('dc_profiles').update(old.id,{status:'blocked'});
      assert.equal((await request('/api/taverna/ticket',b)).status,401);
    } finally {
      await root.collection('dc_profiles').update(old.id,{role:old.role,status:old.status,tavern_master:old.tavern_master,tavern_character:old.tavern_character,display_name:old.display_name});
      await b.collection('dc_profiles').authWithPassword(old.email,password);
    }
  });
  await t.test('jogos dos bastidores: os endereços secretos só abrem para administradores', async () => {
    const games = [
      ['/membros/bastidores/dragao-hero-haq2ck2ijm', /<title>Dragão Hero/],
    ];
    for (const [route, title] of games) {
      const outside = await request(route);
      assert.equal(outside.status, 302);
      assert.equal(outside.headers.get('location'), `/login?next=${encodeURIComponent(route)}`);
      const member = await request(route, a);
      assert.equal(member.status, 404, 'membro comum não descobre a página');
      assert.equal(member.headers.get('cache-control'), 'private, no-store');
      const stage = await request(route, admin);
      assert.equal(stage.status, 200);
      assert.equal(stage.headers.get('cache-control'), 'private, no-store');
      assert.equal(stage.headers.get('x-robots-tag'), 'noindex, nofollow');
      assert.match(await stage.text(), title);
    }
  });
  await t.test('Galdrim na Neve: o Arcade da Taverna abre para membros confirmados', async () => {
    const route = '/membros/jogos/galdrim-na-neve';
    const outside = await request(route);
    assert.equal(outside.status, 302);
    assert.equal(outside.headers.get('location'), `/login?next=${encodeURIComponent(route)}`);
    const waiting = await request(route, pending);
    assert.equal(waiting.status, 302);
    assert.equal(waiting.headers.get('location'), '/membros/quests');
    const game = await request(route, a);
    assert.equal(game.status, 200);
    assert.equal(game.headers.get('cache-control'), 'private, no-store');
    assert.equal(game.headers.get('x-robots-tag'), 'noindex, nofollow');
    const page = await game.text();
    assert.match(page, /<title>Galdrim na Neve/);
    assert.match(page, /href="\/membros\/quests"/, 'o menu do jogo volta ao quadro');
    const board = await (await request('/membros/quests', a)).text();
    assert.match(board, /Arcade da Taverna/);
    assert.match(board, /href="\/membros\/jogos\/galdrim-na-neve"/);
    assert.doesNotMatch(await (await request('/membros/quests', pending)).text(), /Arcade da Taverna/);
    assert.equal((await request('/membros/bastidores/galdrim-na-neve-u0wv2wmx89', admin)).status, 404, 'o endereço de teste fechado saiu');
  });
  await t.test('as rotas Astro protegem mutações e armazenam fotos no PocketBase', async () => {
    const foreign = await request('/api/entries', a, { method: 'POST', headers: { origin: 'https://outro.example' }, body: '{}' });
    assert.equal(foreign.status, 403);
    assert.equal((await request('/api/entries', null, { method: 'POST', body: '{}' })).status, 401);
    const created = await request('/api/entries', listener, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Top via Astro', games, photo: `data:image/png;base64,${png.toString('base64')}` }) });
    assert.equal(created.status, 201); const value = (await created.json()).entry;
    assert.match(value.photo, /^\/api\/media\/dc_entries\//);
    const photo = await request(value.photo); assert.equal(photo.status, 200); assert.match(photo.headers.get('content-type'), /image\/png/);
    const edit = await request(`/api/admin/entries/${value.id}`, admin, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Top editado', games, photo: value.photo }) });
    assert.equal(edit.status, 200);
    const profile = await request('/api/portal/profile', a, { method: 'POST', body: form({ display_name: 'Bron', character_name: 'Bárbaro', bio: 'Minha ficha', avatar: new File([png], 'avatar.png', { type: 'image/png' }) }) });
    assert.equal(profile.status, 200);
    const invite = await request('/api/portal/member', admin, { method: 'POST', body: form({ email: 'http-invite@example.test', phone: '031 98765-4321', display_name: 'Convite HTTP', slug: 'convite-http', role: 'teleouvinte', status: 'active', support_months_prior: '14' }) });
    assert.equal(invite.status, 200, JSON.stringify(await invite.json()));
    // Editing a member never needs the login email, which PocketBase hides from admins.
    const invited = await admin.collection('dc_profiles').getFirstListItem(`slug = 'convite-http'`);
    const promote = await request('/api/portal/member', admin, { method: 'POST', body: form({ id: invited.id, phone: '031 98765-4321', display_name: 'Convite HTTP', slug: 'convite-http', role: 'guilder', status: 'active', level: '3', support_months_prior: '14' }) });
    assert.equal(promote.status, 200, JSON.stringify(await promote.json()));
    const promoted = await admin.collection('dc_profiles').getOne(invited.id);
    assert.deepEqual([promoted.role, promoted.level], ['guilder', 3]);
    await assert.rejects(b.collection('dc_profiles').update(identities[2].id, { is_host: true }));
    const host = await request('/api/portal/member', admin, { method: 'POST', body: form({ id: invited.id, phone: '031 98765-4321', display_name: 'Convite HTTP', slug: 'convite-http', role: 'guilder', status: 'active', support_months_prior: '14', is_host: 'on' }) });
    assert.equal(host.status, 200, JSON.stringify(await host.json()));
    assert.equal((await admin.collection('dc_profiles').getOne(invited.id)).is_host, true);
    assert.equal((await admin.collection('dc_members_public').getFirstListItem("slug = 'convite-http'")).is_host, true);
    assert.equal((await root.collection('dc_profiles').getOne(invited.id)).email, 'http-invite@example.test');
    assert.equal(promoted.support_months, 14);
    const noEmail = await request('/api/portal/member', admin, { method: 'POST', body: form({ phone: '+55 21 98765-4321', display_name: 'Sem e-mail', slug: 'sem-email', role: 'teleouvinte', status: 'active' }) });
    assert.equal(noEmail.status, 200, JSON.stringify(await noEmail.json()));
    const withoutContact = await root.collection('dc_profiles').getFirstListItem(`slug = 'sem-email'`);
    assert.match(withoutContact.email, /@noemail\.invalid$/);
    const rosterBefore = await (await request('/membros/admin/membros', admin)).text();
    assert.match(rosterBefore, /Sem e-mail/);
    assert.match(rosterBefore, /Apoio: 1 ano e 2 meses/);
    await root.collection('dc_profiles').update(withoutContact.id, { password, passwordConfirm: password });
    const noEmailMember = client(backend);
    await noEmailMember.collection('dc_profiles').authWithPassword(withoutContact.email, password);
    const added = await request('/api/portal/profile', noEmailMember, { method: 'POST', body: form({ display_name: 'Sem e-mail', email: 'agora@example.test' }) });
    assert.equal(added.status, 200, JSON.stringify(await added.json()));
    const contactSaved = await root.collection('dc_profiles').getOne(withoutContact.id);
    assert.equal(contactSaved.email, withoutContact.email);
    assert.equal(contactSaved.contact_email, 'agora@example.test');
    await assert.rejects(noEmailMember.collection('dc_profiles').update(withoutContact.id, { contact_email: 'outro@example.test' }));
    await assert.rejects(noEmailMember.send('/api/dc/admin/email-status'));
    const emailStatus = await admin.send('/api/dc/admin/email-status');
    assert.equal(emailStatus.values[withoutContact.id], true);
    assert.equal(emailStatus.values[invited.id], true);
    const adminMember = await (await request(`/membros/admin/membros/${invited.id}`, admin)).text();
    assert.match(adminMember, /Habilitar edição deste membro/);
    assert.match(adminMember, /data-ad-edit-fields[^>]*inert/);
  });
  await t.test('quadro exibe Em breve e impede entregar missões suspensas', async () => {
    const board=await (await request('/membros/quests',b)).text();
    assert.match(board,/Missões da Guilda/);assert.match(board,/Uma fruta por dia/);assert.match(board,/Quem é quem na party/);assert.match(board,/Em breve/);
    for(const route of ['/membros/quests/campanhas','/membros/jogos/trivia','/membros/jogos/quem-disse']) assert.equal((await request(route,b)).headers.get('location'),'/membros/quests');
    for(const key of ['campanhas','ficha','top5']) {
      const sent=await request(`/api/quests/${key}`,b,{method:'POST',body:form({q0:'1'})});
      assert.equal(sent.status,303);assert.equal(sent.headers.get('location'),'/membros/quests');
    }
    assert.equal((await b.collection('dc_profiles').getOne(identities[2].id)).xp,0);
    const mesas=await (await request('/membros/mesas',b)).text();assert.match(mesas,/Filmão Careca/);
  });
  await t.test('missões R14 pelo Astro: upload seguro, espera de três meses e fotos privadas entre sessões',async()=>{
    for(const route of ['/membros/quests/sangue','/membros/quests/filmao']) {
      assert.equal((await request(route)).status,302);
      const page=await request(route,listener);assert.equal(page.status,200);assert.match(await page.text(),route.endsWith('sangue')?/75 XP/:/10 XP por filme/);
    }
    const filmMission=await (await request('/membros/quests/filmao',a)).text();assert.match(filmMission,/10 XP recebidos/);assert.match(filmMission,/filme-teste/);
    assert.equal((await request('/api/quests/sangue',listener,{method:'POST',headers:{origin:'https://outro.example'},body:form({})})).status,403);
    const invalid=await request('/api/quests/sangue',listener,{method:'POST',body:form({photo:new File(['texto'],'falsa.jpg',{type:'image/jpeg'})})});assert.match(invalid.headers.get('location'),/erro=foto/);
    assert.equal((await root.collection('dc_blood_photos').getFullList()).length,0);
    const jpeg=await sharp({create:{width:16,height:12,channels:3,background:'#80452d'}}).jpeg().withMetadata({exif:{IFD0:{Artist:'metadata-removida'}}}).toBuffer();
    const uploaded=await request('/api/quests/sangue',listener,{method:'POST',body:form({photo:new File([jpeg],'doacao.jpg',{type:'image/jpeg'})})});assert.equal(uploaded.status,303);assert.match(uploaded.headers.get('location'),/entregue=1/);
    const rows=await listener.collection('dc_blood_photos').getFullList();assert.equal(rows.length,1);assert.equal(rows[0].shared,false);
    const photo=await request('/api/quests/sangue-foto/'+rows[0].id,listener);assert.equal(photo.status,200);assert.equal(photo.headers.get('cache-control'),'private, no-store');
    const metadata=await sharp(Buffer.from(await photo.arrayBuffer())).metadata();assert.equal(metadata.format,'webp');assert.equal(metadata.exif,undefined);assert.equal(metadata.xmp,undefined);
    assert.equal((await request('/api/quests/sangue-foto/'+rows[0].id,a)).status,404);assert.equal((await request('/api/quests/sangue-foto/'+rows[0].id)).status,401);
    const done=await (await request('/membros/quests/sangue',listener)).text();assert.match(done,/Próxima recompensa disponível/);assert.doesNotMatch(done,/action="\/api\/quests\/sangue"/);
    assert.match(await (await request('/membros/quests',listener)).text(),/Ver meu registro/);
    const repeat=await request('/api/quests/sangue',listener,{method:'POST',body:form({photo:new File([jpeg],'doacao.jpg',{type:'image/jpeg'})})});assert.match(repeat.headers.get('location'),/erro=foto/);
    assert.equal((await root.collection('dc_profiles').getOne(identities[3].id)).xp,75);
  });
  await t.test('importação preserva links, datas, fotos e JSON original sem duplicar listas', async () => {
    const legacyId = 'a89ecb50-8533-4d9b-98d5-52a89b8ad064';
    const filename = path.join(directory, 'entries.json');
    const original = JSON.stringify([{ id: legacyId, name: 'Lista antiga', games, photo: `data:image/png;base64,${png.toString('base64')}`, createdAt: '2025-01-02T12:00:00.000Z' }]);
    await writeFile(filename, original);
    const records = await readLegacyEntries(filename);
    assert.deepEqual(await importLegacyEntries(root, records), { created: 1, skipped: 0 });
    assert.deepEqual(await importLegacyEntries(root, records), { created: 0, skipped: 1 });
    assert.equal(await readFile(filename, 'utf8'), original);
    const lists = await (await request('/api/entries')).json();
    const imported = lists.entries.find(value => value.id === legacyId);
    assert.equal(new Date(imported.createdAt).toISOString(), records[0].createdAt);
    assert.match(imported.photo, /^\/api\/media\/dc_entries\//);
    assert.equal((await request(`/t/${legacyId}`)).status, 200);
    assert.equal((await request(imported.photo)).status, 200);
  });
  await t.test('OAuth Google por código associa convites e ignora papéis enviados pelo cliente', async () => {
    let oauthEmail = 'oauth-new@example.test', oauthId = 'test-google-new';
    provider = createHttpServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(req.url.startsWith('/token') ? JSON.stringify({ access_token: 'test-access', token_type: 'Bearer', expires_in: 3600 }) : JSON.stringify({ sub: oauthId, id: oauthId, name: 'Conta Google', email: oauthEmail, email_verified: true, verified_email: true }));
    });
    await new Promise(resolve => provider.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${provider.address().port}`;
    await root.collections.update('dc_profiles', { oauth2: { enabled: true, providers: [{ name: 'google', clientId: 'test-client', clientSecret: 'test-secret', authURL: base + '/authorize', tokenURL: base + '/token', userInfoURL: base + '/user', pkce: true }] } });
    const oauth = client(backend);
    const newUser = await oauth.collection('dc_profiles').authWithOAuth2Code('google', 'test-code', 'test-verifier', site + '/auth/callback', { role: 'admin', status: 'blocked', display_name: 'Tentativa', slug: 'tentativa', tavern_character:'bron', tavern_master:true }).catch(async error => { await new Promise(resolve => setTimeout(resolve, 100)); t.diagnostic(logs.slice(-5).join('')); throw error; });
    assert.equal(newUser.record.role, 'pending'); assert.equal(newUser.record.status, 'active'); assert.equal(newUser.record.account_linked, true);assert.equal(newUser.record.tavern_character,'');assert.equal(newUser.record.tavern_master,false);
    oauthEmail = 'invited@example.test'; oauthId = 'test-google-invited';
    oauth.authStore.clear();
    const linked = await oauth.collection('dc_profiles').authWithOAuth2Code('google', 'test-code', 'test-verifier', site + '/auth/callback');
    assert.equal(linked.record.role, 'guilder'); assert.equal(linked.record.account_linked, true);assert.equal(linked.record.tavern_character,'troah');
    await assert.rejects(admin.collection('dc_profiles').update(linked.record.id, { email: 'other@example.test' }));
    const start = await request('/auth/google', null, { method: 'POST', body: form({ next: '/membros/ficha' }) });
    assert.equal(start.status, 303); assert.match(start.headers.get('set-cookie'), /HttpOnly/);
    const location = new URL(start.headers.get('location'));
    const cookie = start.headers.get('set-cookie').split(';')[0];
    const invalid = await request('/auth/callback?code=test-code&state=errado', null, { headers: { cookie } });
    assert.equal(invalid.headers.get('location'), '/login?erro=login');
    const callback = await request('/auth/callback?code=test-code&state=' + location.searchParams.get('state'), null, { headers: { cookie } });
    assert.equal(callback.status, 303); assert.equal(callback.headers.get('location'), '/membros/ficha'); assert.match(callback.headers.get('set-cookie'), /dc_auth=/);
  });
  await t.test('login por celular envia código só para números cadastrados e cria a sessão', async () => {
    const member = identities[3];
    await admin.collection('dc_profiles').update(member.id, { phone: '+5511987654321' });
    await assert.rejects(listener.collection('dc_profiles').update(member.id, { phone: '+5511900000000' }));
    await assert.rejects(admin.collection('dc_profiles').update(identities[2].id, { phone: '+5511987654321' }));
    assert.ok(!('phone' in await anonymous.collection('dc_members_public').getOne(member.id)));
    assert.match(await (await request('/login')).text(), /Receber código no WhatsApp/);
    const codeFor = async phone => {
      for (let n = 0; n < 20; n++) {
        const found = logs.join('').match(new RegExp(`código de acesso para \\${phone} via whatsapp: (\\d{6})`, 'g'));
        if (found) return found.at(-1).slice(-6);
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return null;
    };
    const ask = (phone, cookie) => request('/auth/phone', null, { method: 'POST', body: form({ phone, channel: 'whatsapp', next: '/membros/ficha', ...(cookie ? { resend: '1' } : {}) }), headers: cookie ? { cookie } : {} });
    const unknown = await ask('(21) 91111-2222');
    assert.equal(unknown.headers.get('location'), '/login?etapa=codigo&next=%2Fmembros%2Fficha');
    assert.equal(await codeFor('+5521911112222'), null);
    const sent = await ask('(11) 98765-4321');
    assert.equal(sent.status, 303); assert.equal(sent.headers.get('location'), '/login?etapa=codigo&next=%2Fmembros%2Fficha');
    const cookie = sent.headers.getSetCookie().find(value => value.startsWith('dc_phone=')).split(';')[0];
    assert.match((await request('/login?etapa=codigo', null, { headers: { cookie } }).then(r => r.text())), /\+55 \(11\) •••••-4321/);
    const code = await codeFor('+5511987654321');
    assert.match(code, /^\d{6}$/);
    assert.match((await ask(null, cookie)).headers.get('location'), /erro=espera/);
    const verify = value => request('/auth/phone/verify', null, { method: 'POST', body: form({ code: value }), headers: { cookie } });
    assert.match((await verify(code === '000000' ? '111111' : '000000')).headers.get('location'), /erro=codigo/);
    const ok = await verify(code);
    assert.equal(ok.status, 303); assert.equal(ok.headers.get('location'), '/membros/ficha');
    const sessionCookie = ok.headers.getSetCookie().find(value => value.startsWith('dc_auth='));
    assert.match(sessionCookie, /Max-Age=34560000/);
    assert.equal((await root.collections.getOne('dc_profiles')).authToken.duration, 94670856);
    const session = sessionCookie.split(';')[0];
    assert.match(await (await request('/membros/ficha', null, { headers: { cookie: session } })).text(), /Membro 3/);
    assert.match((await verify(code)).headers.get('location'), /erro=codigo/);
    assert.equal((await root.collection('dc_login_codes').getFullList()).length, 1);
    await assert.rejects(admin.collection('dc_login_codes').getFullList());
  });
  await t.test('Entrar com Telegram: PKCE, segredo só no PocketBase e celular verificado do cadastro', async () => {
    assert.match(await (await request('/login')).text(), /Entrar com Telegram/);
    const start = async () => {
      const response = await request('/auth/telegram', null, { method: 'POST', body: form({ next: '/membros/ficha' }) });
      assert.equal(response.status, 303);
      const target = new URL(response.headers.get('location'));
      const cookie = response.headers.getSetCookie().find(value => value.startsWith('dc_telegram=')).split(';')[0];
      return { target, cookie, state: target.searchParams.get('state') };
    };
    const { target, cookie, state } = await start();
    assert.equal(target.origin + target.pathname, `${telegramUrl}/auth`);
    assert.deepEqual(['client_id', 'scope', 'response_type', 'code_challenge_method', 'redirect_uri'].map(key => target.searchParams.get(key)), ['tg-client', 'openid phone', 'code', 'S256', `${site}/auth/telegram/callback`]);
    assert.doesNotMatch(target.href, /tg-secret/);
    const claims = phone => ({ iss: 'https://oauth.telegram.org', aud: 'tg-client', sub: '1', exp: Math.floor(Date.now() / 1000) + 3600, phone_number: phone, phone_number_verified: true });
    const grant = (code, flow, value) => telegramCodes.set(code, { challenge: flow.target.searchParams.get('code_challenge'), redirect: flow.target.searchParams.get('redirect_uri'), claims: value });
    const back = (flow, query) => request(`/auth/telegram/callback?${new URLSearchParams(query)}`, null, { headers: { cookie: flow.cookie } });
    const flow = { target, cookie, state };
    grant('certo', flow, claims('5511987654321'));
    assert.match((await back(flow, { code: 'certo', state: 'outro-estado' })).headers.get('location'), /erro=telegram&/);
    const ok = await back(flow, { code: 'certo', state });
    // The wrong state never reached Telegram, so the code is still good for the real callback.
    assert.equal(ok.status, 303); assert.equal(ok.headers.get('location'), '/membros/ficha');
    const session = ok.headers.getSetCookie().find(value => value.startsWith('dc_auth=')).split(';')[0];
    assert.match(await (await request('/membros/ficha', null, { headers: { cookie: session } })).text(), /Membro 3/);
    assert.match((await back(flow, { code: 'certo', state })).headers.get('location'), /erro=telegram&/);
    const stranger = await start(); grant('estranho', stranger, claims('5521911112222'));
    const unknown = await back(stranger, { code: 'estranho', state: stranger.state });
    assert.match(unknown.headers.get('location'), /erro=telegram-numero/);
    // The member sees which number Telegram sent (masked, digit count kept) to compare with the registration.
    const hint = unknown.headers.getSetCookie().find(value => value.startsWith('dc_telegram_hint=')).split(';')[0];
    assert.match(await (await request('/login?erro=telegram-numero', null, { headers: { cookie: hint } })).text(), /O Telegram informou o número \+55 \(21\) •••••-2222/);
    // Old Telegram accounts may still carry the number without the leading 9.
    const old = await start(); grant('sem-nove', old, claims('551187654321'));
    assert.equal((await back(old, { code: 'sem-nove', state: old.state })).headers.get('location'), '/membros/ficha');
    const forged = await start(); grant('forjado', forged, { ...claims('5511987654321'), aud: 'outro-bot' });
    assert.match((await back(forged, { code: 'forjado', state: forged.state })).headers.get('location'), /erro=telegram&/);
    const expired = await start(); grant('vencido', expired, { ...claims('5511987654321'), exp: 1 });
    assert.match((await back(expired, { code: 'vencido', state: expired.state })).headers.get('location'), /erro=telegram&/);
    const cancelled = await start();
    assert.match((await back(cancelled, { error: 'access_denied', state: cancelled.state })).headers.get('location'), /erro=telegram-cancelado/);
    // Without the PKCE verifier stored in the member's cookie, a stolen code is worthless.
    const stolen = await start(); grant('roubado', stolen, claims('5511987654321'));
    await assert.rejects(anonymous.send('/api/dc/telegram/login', { method: 'POST', body: { code: 'roubado', verifier: 'chute', redirectUri: `${site}/auth/telegram/callback` } }));
    assert.equal((await request('/auth/telegram', null, { method: 'POST', headers: { origin: 'https://outro.example' }, body: form({}) })).status, 403);
  });
  await t.test('ficha de personagem: salva pelo Astro, sela pelo Mestre e publica só o personagem', async () => {
    const member = identities[2];
    const sheet = { display_name: 'Membro 2', character_name: 'Grimbaldo', species: 'Anão', class_name: 'Bardo', alignment: 'caotico-bom', attribute: '4', emblem: 'trovador', especie_name: 'Barriga de pedra', especie_effect: 'Come de tudo.', especie_focus: 'fisico', classe_name: 'Balada desafinada', classe_effect: '', classe_focus: 'mental', especial_name: 'Chegar na hora', especial_effect: 'Uma vez por sessão.', especial_limit: '', bio: 'Nasceu numa mina.' };
    const save = values => request('/api/portal/profile', b, { method: 'POST', body: form(values) });
    assert.equal((await save(sheet)).status, 400);
    assert.equal((await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.', alignment: 'mau-demais' })).status, 400);
    assert.equal((await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.', attribute: '7' })).status, 400);
    // Errors name the field the way the form does, not by its internal name.
    assert.match((await (await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.', bio: 'x'.repeat(601) })).json()).error, /^A história passou do limite de 600 caracteres\.$/);
    // "O que faz" holds 480 characters, even with all three abilities full of accents and symbols.
    const long = 'é&'.repeat(240);
    assert.equal((await save({ ...sheet, especial_limit: 'ç<'.repeat(80), especie_effect: long, classe_effect: long, especial_effect: long })).status, 200);
    assert.match((await (await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.', classe_effect: `${long}x` })).json()).error, /passou do limite de 480 caracteres/);
    assert.equal((await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.' })).status, 200);
    const published = await anonymous.collection('dc_members_public').getOne(member.id);
    assert.equal(published.attribute, 4); assert.equal(published.species, 'Anão'); assert.equal(published.abilities.length, 3);
    assert.ok(!('email' in published) && !('phone' in published));
    await assert.rejects(b.collection('dc_profiles').update(member.id, { level: 5 }));
    await assert.rejects(b.collection('dc_profiles').update(member.id, { sheet_sealed: true }));
    await assert.rejects(b.collection('dc_profiles').update(member.id, { abilities: [{ kind: 'especial', name: 'Sem preço' }] }));
    await admin.collection('dc_profiles').update(member.id, { sheet_sealed: true, level: 2 });
    await assert.rejects(b.collection('dc_profiles').update(member.id, { attribute: 2 }));
    assert.equal((await save({ ...sheet, especial_limit: 'Outro preço', attribute: '2', bio: 'Nova história.' })).status, 200);
    const sealed = await anonymous.collection('dc_members_public').getOne(member.id);
    assert.equal(sealed.attribute, 4); assert.equal(sealed.bio, 'Nova história.'); assert.equal(sealed.abilities[2].limit, 'Só se ninguém estiver esperando.');
    assert.equal((await request('/membros/aventureiros/membro-2')).status, 302);
    const page = await (await request('/membros/aventureiros/membro-2', a)).text();
    assert.match(page, /Grimbaldo/); assert.match(page, /Chegar na hora/); assert.match(page, /Caótico e Bom/); assert.doesNotMatch(page, /member2@example\.test/);
    const editor = await request('/membros/ficha/editar', b);
    assert.equal(editor.status, 200);
    const forge = await editor.text();
    assert.equal(forge.match(/role="tab"/g)?.length, 7);
    assert.equal(forge.match(/role="tabpanel"/g)?.length, 7);
    assert.equal(forge.match(/data-panel="[a-z]+"[^>]*hidden/g)?.length, 6);
    assert.match(forge, /value="Grimbaldo"/); assert.match(forge, /Nova história\./);
    assert.equal((await request('/membros/ficha/editar')).status, 302);
  });
  await t.test('Filmão no Astro: prateleira, sala do filme e conversa pelo proxy', async () => {
    const shelf = await request('/membros/filmao', a);
    assert.equal(shelf.status, 200); const html = await shelf.text();
    assert.match(html, /Próximo filme/); assert.match(html, /href="\/membros\/filmao\/proximo-filme"/);
    const page = await request('/membros/filmao/proximo-filme', a);
    assert.equal(page.status, 200); const body = await page.text();
    assert.match(body, /Assistam sem trailer!/); assert.match(body, /data-room=/); assert.match(body, /Dados do JustWatch via TMDB/);
    assert.equal((await request('/membros/filmao/nao-existe', a)).status, 404);
    assert.equal((await request('/membros/filmao/proximo-filme')).status, 302);
    const say = (pb, headers = {}) => request('/api/filmao/proximo-filme', pb, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ action: 'say', body: 'Pelo Astro', phase: 'depois', profile_id: identities[0].id }) });
    assert.equal((await say(null)).status, 401);
    assert.equal((await say(b, { origin: 'https://outro.example' })).status, 403);
    await new Promise(resolve => setTimeout(resolve, 4200)); // the hooks keep a few seconds between two messages of a member
    const sent = await say(b);
    assert.equal(sent.status, 200);
    const message = (await sent.json()).messages.find(m => m.body === 'Pelo Astro');
    assert.equal(message.by, identities[2].id, 'o autor vem do token, não do corpo');
    const poll = await request('/api/filmao/proximo-filme?v=velha', a);
    assert.equal(poll.status, 200); assert.match(poll.headers.get('cache-control'), /no-store/);
    // The team writes why the film was picked from the admin panel.
    const update = await request('/api/portal/film-session', admin, { method: 'POST', body: form({ film_id: (await admin.collection('dc_films').getFirstListItem(`slug = 'proximo-filme'`)).id, selected_by: identities[2].id, status: 'em_andamento', pitch: 'Novo motivo' }) });
    assert.equal(update.status, 200);
    const soonFilm = await admin.collection('dc_films').getFirstListItem("slug = 'proximo-filme'");
    const editor = await (await request('/membros/admin/filmao/'+soonFilm.id+'?aba=sessao', admin)).text();
    assert.doesNotMatch(editor, /name="(?:watch_deadline|discussion_date)"/);
    assert.match(editor, /Comentários e notas ficam abertos, sem prazo/);
    const unscheduled = await admin.collection('dc_films').create({title:'Sem prazo',slug:'sem-prazo',year:2026});
    const opened = await request('/api/portal/film-session', admin, {method:'POST',body:form({film_id:unscheduled.id,status:'em_andamento'})});
    assert.equal(opened.status,200);
    const noDates = await admin.collection('dc_film_sessions').getFirstListItem('film_id = "'+unscheduled.id+'"');
    assert.equal(noDates.watch_deadline,'');
    assert.equal(noDates.discussion_date,'');
    assert.equal((await admin.collection('dc_film_sessions').getFirstListItem(`selected_by = '${identities[2].id}'`)).pitch, 'Novo motivo');
  });
  await t.test('sessão encerrada ou prazo expirado mantém notas e votos abertos', async () => {
    const session = await admin.collection('dc_film_sessions').getFirstListItem(`film_id = '${film.id}'`);
    await admin.collection('dc_film_sessions').update(session.id, { status: 'encerrado' });
    assert.equal((await a.collection('dc_film_reviews').update(review.id, { rating: 4.5 })).rating,4.5);
    assert.equal((await b.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[2].id, rating: 3 })).rating,3);
    const closedRoom=await a.send('/api/dc/filmao/filme-teste',{method:'GET'});
    assert.equal(closedRoom.me.canRate,true);
    assert.deepEqual(closedRoom.open,{antes:true,durante:true,depois:true});
    const talked=await a.send('/api/dc/filmao/filme-teste',{method:'POST',body:{action:'say',phase:'depois',body:'Comentário depois da sessão'}});
    const comment=talked.messages.find(row=>row.body==='Comentário depois da sessão');
    const reacted=await b.send('/api/dc/filmao/filme-teste',{method:'POST',body:{action:'react',id:comment.id,emoji:'🐉'}});
    assert.equal(reacted.messages.find(row=>row.id===comment.id).reactions['🐉'],1);
    await admin.collection('dc_film_sessions').update(session.id, { status: 'em_andamento', watch_deadline: '2000-01-01' });
    assert.equal((await a.collection('dc_film_reviews').update(review.id, { rating: 4.5 })).rating,4.5);
  });
  await t.test('R18: aniversário no Salão, mural com texto escapado, privacidade e CSRF',async()=>{
    const md=new Date(Date.now()-10800000).toISOString().slice(5,10),bid=identities[2].id;
    await b.send('/api/dc/birthdays/date',{method:'POST',body:{md}});
    assert.match(await (await request('/membros',a)).text(),/Hoje tem festa na Guilda/);
    const form=new URLSearchParams({recipient:bid,body:'Parabéns <script>alert(1)</script>'});
    assert.equal((await request('/api/birthdays',a,{method:'POST',body:form,headers:{origin:'https://outro.example'}})).status,403);
    assert.equal((await request('/api/birthdays',a,{method:'POST',body:form})).status,303);
    const target=await root.collection('dc_profiles').getOne(bid);
    const page=await (await request(`/membros/aventureiros/${target.slug}`,a)).text();
    assert.match(page,/Mural de parabéns/);assert.match(page,/Parabéns &lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(page,/<script>alert\(1\)<\/script>/);
    assert.match(await (await request('/membros/ficha',b)).text(),/Parabéns &lt;script&gt;/);
    await b.send('/api/dc/birthdays/date',{method:'POST',body:{md,hidden:true}});
    assert.doesNotMatch(await (await request(`/membros/aventureiros/${target.slug}`,a)).text(),/Parabéns &lt;script&gt;/);
  });
  await t.test('R18: retrato frontal restaurável, upload personalizado preservado e pré-cadastro sem telefone',async()=>{
    const create=await request('/api/portal/member',admin,{method:'POST',body:form({display_name:'Membro sem telefone',slug:'sem-telefone-r18',role:'guilder',status:'active'})});assert.equal(create.status,200);const id=(await create.json()).id;const created=await root.collection('dc_profiles').getOne(id);assert.equal(created.phone,'');assert.match(created.email,/@noemail.invalid$/);
    await root.collection('dc_profiles').update(identities[1].id,{avatar_url:'https://example.test/portrait.png'});
    const current=await root.collection('dc_profiles').getOne(identities[1].id);assert.equal(current.portrait_default,'/guild/portraits/oria.png');
    assert.match(await (await request('/membros/ficha/editar',a)).text(),/Voltar para a arte do meu personagem/);
    const reset=await request('/api/portal/profile',a,{method:'POST',body:form({display_name:'Personagem',use_character_portrait:'on'})});assert.equal(reset.status,200);const restored=await root.collection('dc_profiles').getOne(identities[1].id);assert.equal(restored.avatar,'');assert.equal(restored.avatar_url,'/guild/portraits/oria.png');
    assert.equal((await request(restored.avatar_url)).status,200);
    const personalFeat=await root.collection('dc_achievements').create({name:'Feito com arte personalizada',description:'Detalhes somente ao abrir a medalha',rarity:'Raro',active:true,image_url:'/guild/achievements/cacador-pergaminhos.webp'});
    await root.collection('dc_profile_achievements').create({profile_id:identities[1].id,achievement_id:personalFeat.id,awarded_at:'2026-11-02'});
    const sheet=await (await request('/membros/ficha',a)).text();assert.match(sheet,/data-medal-trigger/);assert.match(sheet,/popover="auto"/);assert.match(sheet,/aria-label="Feito com arte personalizada"/);assert.match(sheet,/src="\/guild\/achievements\/cacador-pergaminhos\.webp"/);assert.doesNotMatch(sheet,/<li class="feat feat-/);

    const archive=await(await request('/membros/pergaminhos',a)).text();assert.match(archive,/aria-label="Fechar Meus pergaminhos e voltar à Taverna"/);assert.match(archive,/href="\/membros\/taverna"/);
    const blood=await (await request('/membros/quests/sangue',a)).text();assert.match(blood,/\(pode substituir por outro ato de caridade\)/);
  });
  await t.test('R18: cada quadro tem ranking completo e Taverna exige personagem pronto',async()=>{
    await root.collection('dc_profiles').update(identities[1].id,{xp:101,is_host:false,avatar_url:'/guild/portraits/oria.png'});
    await root.collection('dc_profiles').update(identities[2].id,{xp:100,is_host:false,avatar_url:'https://example.test/custom-ranking.png'});
    const ranking=await (await request('/membros/rankings?completo=xp',a)).text();
    assert.match(ranking,/src="\/guild\/portraits\/oria\.png"/,'ranking deve usar o retrato padrão, além de arquivos enviados');
    assert.match(ranking,/src="https:\/\/example\.test\/custom-ranking\.png"/,'ranking preserva imagens personalizadas');
    assert.match(ranking,/Mostrar os cinco primeiros/);assert.equal((ranking.match(/Ver ranking completo/g)||[]).length,4);
    const unassigned=await (await request('/membros/taverna',admin)).text();assert.match(unassigned,/Seu personagem está a caminho/);assert.equal((await request('/api/taverna/ticket',pending)).status,403);
    await root.collection('dc_profiles').update(identities[3].id,{tavern_character:'aleph'});assert.equal((await request('/api/taverna/ticket',listener)).status,200,'membro com personagem entra sem estar na antiga TAVERNA_ALLOW');
  });
  await t.test('bloqueio remove perfil público e invalida as permissões do token existente', async () => {
    await admin.collection('dc_profiles').update(identities[1].id, { status: 'blocked' });
    await assert.rejects(a.collection('dc_profiles').authRefresh());
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { bio: 'Alteração' }));
    await assert.rejects(anonymous.collection('dc_members_public').getOne(identities[1].id));
    assert.equal((await anonymous.collection('dc_reviews_public').getFullList({filter: `profile_id = '${identities[1].id}'`})).length, 0);
    assert.equal((await request('/membros/ficha', a)).status, 302);
  });
  await t.test('auditoria é privada e não permite falsificar registros', async () => {
    assert.ok((await admin.collection('dc_admin_audit_log').getFullList()).length >= 4);
    assert.equal((await b.collection('dc_admin_audit_log').getFullList()).length, 0);
    await assert.rejects(b.collection('dc_admin_audit_log').create({ action: 'FAKE', target_type: 'perfil' }));
  });
  await t.test('dados e arquivos permanecem depois de reiniciar o PocketBase', async () => {
    await stop(pocketbase);
    pocketbase = spawn(binaryPath, ['serve', `--http=127.0.0.1:${port}`, '--dir', directory, ...backendArgs, '--hooksWatch=false'], { stdio: ['ignore', 'ignore', 'ignore'] });
    await ready(backend + '/api/health', pocketbase);
    const stored = await anonymous.collection('dc_entries').getOne(entry.id);
    assert.equal(stored.games.length, 5);
    assert.equal((await fetch(anonymous.files.getURL(stored, stored.photo))).status, 200);
  });
});
