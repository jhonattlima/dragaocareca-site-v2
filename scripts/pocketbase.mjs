import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile, writeFile, open, chmod, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const PB_VERSION = '0.40.4';
export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export const pbRoot = path.join(projectRoot, 'pocketbase');
export const binaryPath = path.join(pbRoot, '.bin', process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
export const backendArgs = ['--hooksDir', path.join(pbRoot, 'pb_hooks'), '--migrationsDir', path.join(pbRoot, 'pb_migrations'), '--automigrate=false'];
const stateFile = path.join(pbRoot, '.runtime.json');
const logFile = path.join(pbRoot, 'pocketbase.log');

export async function installPocketBase() {
  try {
    const version = spawnSync(binaryPath, ['--version'], { encoding: 'utf8' });
    if (version.status === 0 && version.stdout.includes(PB_VERSION)) return binaryPath;
  } catch { /* first installation */ }
  const platform = { linux: 'linux', darwin: 'darwin', win32: 'windows' }[process.platform];
  const arch = { x64: 'amd64', arm64: 'arm64' }[process.arch];
  if (!platform || !arch) throw new Error('Plataforma não suportada pelo instalador do PocketBase.');
  const name = `pocketbase_${PB_VERSION}_${platform}_${arch}.zip`;
  const base = `https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/`;
  const directory = path.dirname(binaryPath);
  await mkdir(directory, { recursive: true });
  const [archive, manifest] = await Promise.all([fetch(base + name), fetch(base + 'checksums.txt')]);
  if (!archive.ok || !manifest.ok) throw new Error('Não foi possível baixar a versão oficial do PocketBase.');
  const bytes = Buffer.from(await archive.arrayBuffer());
  const checksum = (await manifest.text()).split('\n').find(line => line.trim().endsWith(name))?.trim().split(/\s+/)[0];
  if (!checksum || createHash('sha256').update(bytes).digest('hex') !== checksum) throw new Error('Checksum do PocketBase inválido.');
  const zipPath = path.join(directory, name);
  await writeFile(zipPath, bytes);
  const result = process.platform === 'win32'
    ? spawnSync('tar', ['-xf', zipPath, '-C', directory, 'pocketbase.exe'], { encoding: 'utf8' })
    : spawnSync('unzip', ['-o', zipPath, 'pocketbase', '-d', directory], { encoding: 'utf8' });
  await rm(zipPath, { force: true });
  if (result.status !== 0) throw new Error(`Não foi possível extrair o PocketBase: ${result.stderr || 'verifique tar ou unzip'}`);
  await chmod(binaryPath, 0o755);
  return binaryPath;
}

async function state() {
  try { return JSON.parse(await readFile(stateFile, 'utf8')); } catch { return null; }
}
function alive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }
async function run(command) {
  if (command === 'install') { await installPocketBase(); console.log(`PocketBase ${PB_VERSION} instalado.`); return; }
  const previous = await state();
  if (command === 'status') { console.log(previous && alive(previous.pid) ? `PocketBase ativo em ${previous.url} (PID ${previous.pid}).` : 'PocketBase não está rodando.'); return; }
  if (command === 'logs') { console.log((await readFile(logFile, 'utf8').catch(() => 'Sem logs.')).replace(/pbinstall\/[^\s]+/g, 'pbinstall/[token omitido]')); return; }
  if (command === 'stop') {
    if (previous && alive(previous.pid)) {
      // Only stop the process owned by this project's launcher.
      if (process.platform === 'linux' && !(await readFile(`/proc/${previous.pid}/cmdline`, 'utf8')).includes(binaryPath)) throw new Error('O PID não pertence a este PocketBase.');
      process.kill(previous.pid, 'SIGTERM');
      for (let i = 0; i < 50 && alive(previous.pid); i++) await new Promise(resolve => setTimeout(resolve, 100));
      if (alive(previous.pid)) throw new Error('O PocketBase ainda está encerrando. Tente parar novamente em instantes.');
    }
    await rm(stateFile, { force: true });
    console.log('PocketBase parado.'); return;
  }
  if (command !== 'start') throw new Error('Use install, start, stop, status ou logs.');
  if (previous && alive(previous.pid)) { console.log(`PocketBase já está ativo em ${previous.url}.`); return; }
  await installPocketBase();
  const port = process.env.POCKETBASE_PORT || '8090';
  const url = `http://127.0.0.1:${port}`;
  try { if ((await fetch(url + '/api/health', { signal: AbortSignal.timeout(1000) })).ok) throw new Error(`Já existe um serviço em ${url}; configure POCKETBASE_PORT.`); } catch (error) { if (error.message.startsWith('Já existe')) throw error; }
  const log = await open(logFile, 'a');
  const child = spawn(binaryPath, ['serve', `--http=127.0.0.1:${port}`, '--dir', path.join(pbRoot, 'pb_data'), ...backendArgs], { cwd: pbRoot, detached: true, stdio: ['ignore', log.fd, log.fd] });
  child.unref(); await log.close();
  await writeFile(stateFile, JSON.stringify({ pid: child.pid, url }));
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(url + '/api/health', { signal: AbortSignal.timeout(500) })).ok) { console.log(`PocketBase ativo em ${url}\nPainel: ${url}/_/`); return; } } catch { /* wait for startup */ }
    if (!alive(child.pid)) throw new Error(`PocketBase encerrou. Consulte ${logFile}.`);
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  process.kill(child.pid, 'SIGTERM'); await rm(stateFile, { force: true });
  throw new Error('PocketBase não ficou pronto; consulte npm run pb:logs.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await run(process.argv[2] || 'status').catch(error => { console.error(error.message); process.exitCode = 1; });
}
