import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:net';
import { createServer as createHttpServer } from 'node:http';
import PocketBase, { BaseAuthStore } from 'pocketbase';
import { binaryPath, backendArgs, projectRoot } from '../../scripts/pocketbase.mjs';
import { readLegacyEntries, importLegacyEntries } from '../../scripts/import-top5.mjs';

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
  const port = await freePort(), appPort = await freePort();
  const backend = `http://127.0.0.1:${port}`, site = `http://127.0.0.1:${appPort}`;
  let pocketbase, astro, provider;
  const logs = [];
  t.after(async () => { await stop(astro); await stop(pocketbase); if (provider) await new Promise(resolve => provider.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  await execute(binaryPath, ['superuser', 'create', 'tests@example.test', password, '--dir', directory, ...backendArgs]);
  pocketbase = spawn(binaryPath, ['serve', `--http=127.0.0.1:${port}`, '--dir', directory, ...backendArgs, '--hooksWatch=false', '--dev'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DC_OTP_DEV_LOG: 'true' } });
  pocketbase.stdout.on('data', data => logs.push(String(data)));
  pocketbase.stderr.on('data', data => logs.push(String(data)));
  await ready(backend + '/api/health', pocketbase);
  const root = client(backend), anonymous = client(backend);
  await root.collection('_superusers').authWithPassword('tests@example.test', password);
  await root.collections.update('dc_profiles', { passwordAuth: { enabled: true, identityFields: ['email'] } });
  const identities = [];
  for (const role of ['admin', 'guilder', 'guilder', 'teleouvinte', 'pending']) {
    const i = identities.length;
    identities.push(await root.collection('dc_profiles').create({ email: `member${i}@example.test`, password, passwordConfirm: password, verified: true, display_name: `Membro ${i}`, slug: `membro-${i}`, role, status: 'active' }));
  }
  const users = await Promise.all(identities.map(async record => { const pb = client(backend); await pb.collection('dc_profiles').authWithPassword(record.email, password); return pb; }));
  const [admin, a, b, listener, pending] = users;
  let film, entry, review;
  await t.test('perfis públicos não expõem e-mail nem campos privados e pendentes não são publicados', async () => {
    const profiles = await anonymous.collection('dc_members_public').getFullList();
    assert.equal(profiles.length, 4);
    assert.ok(profiles.every(p => !('email' in p) && !('status' in p) && !('verified' in p) && !('account_linked' in p)));
    assert.equal((await anonymous.collection('dc_profiles').getFullList()).length, 0);
  });
  await t.test('membro só lê seu cadastro e não promove a própria conta', async () => {
    assert.equal((await a.collection('dc_profiles').getFullList()).length, 1);
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { role: 'admin' }));
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { support_months: 99 }));
    await a.collection('dc_profiles').update(identities[1].id, { bio: 'Aventureiro da Guilda' });
  });
  await t.test('pré-cadastro por administrador cria uma conta e não altera o próprio acesso', async () => {
    const invitation = await admin.collection('dc_profiles').create({ email: 'invited@example.test', display_name: 'Convidado', slug: 'convidado', role: 'guilder', status: 'active', password, passwordConfirm: password });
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
  await t.test('Guilder avalia de 0 a 5 em meios, sem duplicatas nem edições alheias', async () => {
    film = await admin.collection('dc_films').create({ title: 'Filme de teste', slug: 'filme-teste', year: 2000, poster: new File([png], 'cartaz.png', { type: 'image/png' }) });
    await admin.collection('dc_film_sessions').create({ film_id: film.id, watch_deadline: '2099-01-01', status: 'em_andamento' });
    review = await a.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[1].id, rating: 0, comment: 'Minha nota' });
    await assert.rejects(a.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[1].id, rating: 5 }));
    for (const rating of [-0.5, 5.5, 4.04, 4.25]) await assert.rejects(b.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[2].id, rating }));
    await assert.rejects(b.collection('dc_film_reviews').update(review.id, { rating: 5 }));
    await assert.rejects(listener.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[3].id, rating: 5 }));
  });
  astro = spawn(process.execPath, [path.join(projectRoot, 'dist/server/entry.mjs')], { cwd: projectRoot, env: { ...process.env, HOST: '127.0.0.1', PORT: String(appPort), POCKETBASE_URL: backend, PORTAL_ENABLED: 'true' }, stdio: ['ignore', 'pipe', 'pipe'] });
  astro.stderr.on('data', data => logs.push(String(data)));
  await ready(site + '/api/entries', astro);
  const request = (path, pb, options = {}) => fetch(site + path, { redirect: 'manual', ...options, headers: { origin: site, ...(pb ? { cookie: `dc_auth=${pb.authStore.token}` } : {}), ...options.headers } });
  const form = data => { const f = new FormData(); for (const [key, value] of Object.entries(data)) f.set(key, value); return f; };
  await t.test('Astro consulta o backend e mantém sessões de dois usuários separadas', async () => {
    for (const route of ['/', '/podcast', '/guilda', `/t/${entry.id}`]) {
      const result = await request(route);
      assert.equal(result.status, 200, route);
      assert.match(result.headers.get('cache-control'), /private, no-store/);
      assert.match(result.headers.get('vary'), /Cookie/);
    }
    // The members' app is its own area: every page needs a login and the public site only links to its door.
    for (const route of ['/membros', '/membros/ficha', '/membros/ficha/editar', '/membros/aventureiros', '/membros/filmao', '/membros/top5', '/membros/medalhas', '/membros/feitos']) {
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
    const guild = await (await request('/guilda')).text();
    assert.doesNotMatch(guild, /href="\/(filmaocareca|top5|medalhas|feitos|perfil)/); assert.match(guild, /href="\/login"/);
    // The public site never reflects a login: even signed in, it only offers the door.
    for (const route of ['/', '/guilda', '/podcast']) {
      const html = await (await request(route, a)).text();
      assert.match(html, /class="sh-login" href="\/login"/, route); assert.doesNotMatch(html, /Abrir o Salão|Bem-vindo de volta|href="\/membros/, route);
    }
    // The door stands on its own, without the site's header and menu.
    const door = await (await request('/login')).text();
    assert.doesNotMatch(door, /class="sh[ "]/); assert.match(door, /class="gate-bar"/);
    assert.equal((await request('/admin')).status, 302);
    assert.equal((await request('/admin', listener)).status, 403);
    assert.equal((await request('/admin', admin)).status, 200);
    const [first, second] = await Promise.all([request('/membros/ficha', a), request('/membros/ficha', b)]);
    assert.match(await first.text(), /Membro 1/); assert.match(await second.text(), /Membro 2/);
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
    const invite = await request('/api/portal/member', admin, { method: 'POST', body: form({ email: 'http-invite@example.test', display_name: 'Convite HTTP', slug: 'convite-http', role: 'teleouvinte', status: 'active' }) });
    assert.equal(invite.status, 200, JSON.stringify(await invite.json()));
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
    const newUser = await oauth.collection('dc_profiles').authWithOAuth2Code('google', 'test-code', 'test-verifier', site + '/auth/callback', { role: 'admin', status: 'blocked', display_name: 'Tentativa', slug: 'tentativa' }).catch(async error => { await new Promise(resolve => setTimeout(resolve, 100)); t.diagnostic(logs.slice(-5).join('')); throw error; });
    assert.equal(newUser.record.role, 'pending'); assert.equal(newUser.record.status, 'active'); assert.equal(newUser.record.account_linked, true);
    oauthEmail = 'invited@example.test'; oauthId = 'test-google-invited';
    oauth.authStore.clear();
    const linked = await oauth.collection('dc_profiles').authWithOAuth2Code('google', 'test-code', 'test-verifier', site + '/auth/callback');
    assert.equal(linked.record.role, 'guilder'); assert.equal(linked.record.account_linked, true);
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
    assert.match(await (await request('/login')).text(), /Receber o código pelo/);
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
    assert.match(sessionCookie, /Max-Age=2592000/);
    assert.equal((await root.collections.getOne('dc_profiles')).authToken.duration, 2592000);
    const session = sessionCookie.split(';')[0];
    assert.match(await (await request('/membros/ficha', null, { headers: { cookie: session } })).text(), /Membro 3/);
    assert.match((await verify(code)).headers.get('location'), /erro=codigo/);
    assert.equal((await root.collection('dc_login_codes').getFullList()).length, 1);
    await assert.rejects(admin.collection('dc_login_codes').getFullList());
  });
  await t.test('ficha de personagem: salva pelo Astro, sela pelo Mestre e publica só o personagem', async () => {
    const member = identities[2];
    const sheet = { display_name: 'Membro 2', character_name: 'Grimbaldo', species: 'Anão', class_name: 'Bardo', alignment: 'caotico-bom', attribute: '4', emblem: 'trovador', especie_name: 'Barriga de pedra', especie_effect: 'Come de tudo.', especie_focus: 'fisico', classe_name: 'Balada desafinada', classe_effect: '', classe_focus: 'mental', especial_name: 'Chegar na hora', especial_effect: 'Uma vez por sessão.', especial_limit: '', bio: 'Nasceu numa mina.' };
    const save = values => request('/api/portal/profile', b, { method: 'POST', body: form(values) });
    assert.equal((await save(sheet)).status, 400);
    assert.equal((await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.', alignment: 'mau-demais' })).status, 400);
    assert.equal((await save({ ...sheet, especial_limit: 'Só se ninguém estiver esperando.', attribute: '7' })).status, 400);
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
  await t.test('sessão encerrada ou prazo expirado impede criação e edição de notas', async () => {
    const session = await admin.collection('dc_film_sessions').getFirstListItem(`film_id = '${film.id}'`);
    await admin.collection('dc_film_sessions').update(session.id, { status: 'encerrado' });
    await assert.rejects(a.collection('dc_film_reviews').update(review.id, { rating: 4.5 }));
    await assert.rejects(b.collection('dc_film_reviews').create({ film_id: film.id, profile_id: identities[2].id, rating: 3 }));
    await admin.collection('dc_film_sessions').update(session.id, { status: 'em_andamento', watch_deadline: '2000-01-01' });
    await assert.rejects(a.collection('dc_film_reviews').update(review.id, { rating: 4.5 }));
  });
  await t.test('bloqueio remove perfil público e invalida as permissões do token existente', async () => {
    await admin.collection('dc_profiles').update(identities[1].id, { status: 'blocked' });
    await assert.rejects(a.collection('dc_profiles').authRefresh());
    await assert.rejects(a.collection('dc_profiles').update(identities[1].id, { bio: 'Alteração' }));
    await assert.rejects(anonymous.collection('dc_members_public').getOne(identities[1].id));
    assert.equal((await anonymous.collection('dc_reviews_public').getFullList()).length, 0);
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
