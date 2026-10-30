// Tries the Taverna with two members without touching the real data: a temporary PocketBase with two test
// members (Galdrim and Molina), the built site and the Taverna server, plus a door that signs each one in.
// Ctrl+C stops everything and erases the temporary database. Run with `npm run taverna:demo` (builds first).
import { spawn, execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createNetServer } from 'node:net';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { binaryPath, backendArgs, projectRoot } from './pocketbase.mjs';

const execute = promisify(execFile);
// The demo database starts empty: no import of the real supporters (it would take the test characters).
process.env.DC_SUPPORT_IMPORT ??= '0';
const members = [
  { email: 'galdrim@example.test', display_name: 'Teste Um', character_name: 'Galdrim', slug: 'teste-um', species: 'Elfo', class_name: 'Mago', emblem: 'arcano', level: 3, tavern_character: 'galdrim' },
  { email: 'molina@example.test', display_name: 'Teste Dois', character_name: 'Molina', slug: 'teste-dois', species: 'Humano', class_name: 'Druida', emblem: 'guardiao', level: 5, tavern_character: 'molina' },
  { email: 'anya@example.test', display_name: 'Teste Três', character_name: 'Anya', slug: 'teste-tres', species: 'Meio-elfa', class_name: 'Curandeira', emblem: 'arcano', level: 2, tavern_character: 'anya' },
];

const missing = [
  [binaryPath, 'npm run pb:install'],
  [path.join(projectRoot, 'taverna/node_modules'), 'npm run taverna:install'],
  [path.join(projectRoot, 'dist/server/entry.mjs'), 'npm run build'],
].find(([file]) => !existsSync(file));
if (missing) { console.error(`Falta preparar o projeto. Rode antes: ${missing[1]}`); process.exit(1); }

async function freePort() { const server = createNetServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); const { port } = server.address(); await new Promise(resolve => server.close(resolve)); return port; }
async function ready(url) {
  for (let n = 0; n < 150; n++) { try { if ((await fetch(url)).ok) return; } catch { /* starting */ } await new Promise(resolve => setTimeout(resolve, 100)); }
  throw new Error(`não respondeu: ${url}`);
}

const directory = await mkdtemp(path.join(tmpdir(), 'taverna-demo-'));
const children = [];
let door;
// Each child gets its own process group, so the terminal's Ctrl+C reaches only this script, which then
// stops every child once.
const run = (command, args, options) => { const child = spawn(command, args, { stdio: ['ignore', 'ignore', 'inherit'], detached: true, ...options }); children.push(child); return child; };
async function stop(code = 0) {
  for (const child of children) child.kill('SIGTERM');
  door?.close();
  await new Promise(resolve => setTimeout(resolve, 500));
  await rm(directory, { recursive: true, force: true });
  if (!code) console.log('\nTudo desligado e banco temporário apagado.');
  process.exit(code);
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

try {
  console.log('Subindo PocketBase temporário, site e Taverna…');
  const password = randomBytes(24).toString('hex'), secret = randomBytes(32).toString('base64url');
  // DEMO_DOOR_PORT / DEMO_SITE_PORT pin the two addresses people open (e.g. for a preview pane).
  const fixed = name => Number(process.env[name]) || freePort();
  const [pbPort, sitePort, tavernPort, doorPort] = await Promise.all([freePort(), fixed('DEMO_SITE_PORT'), freePort(), fixed('DEMO_DOOR_PORT')]);
  const backend = `http://127.0.0.1:${pbPort}`;

  await execute(binaryPath, ['superuser', 'create', 'demo@example.test', password, '--dir', directory, ...backendArgs]);
  run(binaryPath, ['serve', `--http=127.0.0.1:${pbPort}`, '--dir', directory, ...backendArgs, '--hooksWatch=false']);
  await ready(`${backend}/api/health`);
  const call = async (route, body, token, method = 'POST') => {
    const response = await fetch(backend + route, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: token } : {}) }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(`${route}: ${data.message ?? response.status} ${JSON.stringify(data.data ?? {})}`);
    return data;
  };
  const root = (await call('/api/collections/_superusers/auth-with-password', { identity: 'demo@example.test', password })).token;
  await call('/api/collections/dc_profiles', { passwordAuth: { enabled: true, identityFields: ['email'] } }, root, 'PATCH');
  const tokens = [];
  for (const member of members) {
    // The first member is the Mestre: /tavernav2?personagens=1 lets them try every character.
    const master = member === members[0] ? { role: 'admin', tavern_master: true } : { role: 'guilder' };
    await call('/api/collections/dc_profiles/records', { ...member, password, passwordConfirm: password, verified: true, status: 'active', ...master }, root);
    tokens.push((await call('/api/collections/dc_profiles/auth-with-password', { identity: member.email, password })).token);
  }

  const env = { ...process.env, TAVERNA_SECRET: secret };
  run(process.execPath, ['src/main.ts'], { cwd: path.join(projectRoot, 'taverna'), env: { ...env, HOST: '127.0.0.1', PORT: String(tavernPort) } });
  await ready(`http://127.0.0.1:${tavernPort}/saude`);
  run(process.execPath, ['dist/server/entry.mjs'], { cwd: projectRoot, env: { ...env, HOST: '127.0.0.1', PORT: String(sitePort), POCKETBASE_URL: backend, PORTAL_ENABLED: 'true', TAVERNA_URL: `http://127.0.0.1:${tavernPort}`, GUILD_URL: '', SITE_URL: '' } });
  await ready(`http://127.0.0.1:${sitePort}/`);

  // /entrar/<n> leaves the nth member's session cookie on the host it was opened from (cookies ignore the
  // port) and goes on to the Taverna there. 127.0.0.1 and guilda.localhost keep separate cookies, so the two
  // links are two members in the same browser.
  door = createServer((req, res) => {
    const token = tokens[Number(req.url?.match(/^\/entrar\/(\d)$/)?.[1])];
    if (!token) { res.writeHead(404); return res.end(); }
    const host = (req.headers.host ?? '127.0.0.1').split(':')[0];
    res.writeHead(302, { 'Set-Cookie': `dc_auth=${token}; Path=/; HttpOnly; SameSite=Lax`, Location: `http://${host}:${sitePort}/membros/taverna` });
    res.end();
  });
  await new Promise(resolve => door.listen(doorPort, '127.0.0.1', resolve));

  console.log(`
Pronto! Abra cada link numa janela própria, lado a lado:
  Galdrim: http://127.0.0.1:${doorPort}/entrar/0
  Molina:  http://guilda.localhost:${doorPort}/entrar/1
  Anya:    http://localhost:${doorPort}/entrar/2

Para desligar tudo: Ctrl+C.`);
} catch (error) {
  console.error(`Não deu para subir a demonstração: ${error.message}`);
  await stop(1);
}
