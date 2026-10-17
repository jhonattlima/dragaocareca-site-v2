import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PocketBase, { BaseAuthStore, ClientResponseError } from 'pocketbase';
import { projectRoot } from './pocketbase.mjs';

export async function readLegacyEntries(filename) {
  const entries = JSON.parse(await readFile(filename, 'utf8'));
  if (!Array.isArray(entries)) throw new Error('O arquivo precisa conter uma lista de Top 5.');
  for (const entry of entries) {
    if (!entry || typeof entry.id !== 'string' || !entry.id || entry.id.length > 80 || typeof entry.name !== 'string' || !Array.isArray(entry.games) || entry.games.length !== 5 || !Number.isFinite(Date.parse(entry.createdAt))) throw new Error('Um dos registros antigos está incompleto. O arquivo original foi preservado.');
  }
  return entries;
}

export async function importLegacyEntries(client, entries) {
  const result = { created: 0, skipped: 0 };
  for (const entry of entries) {
    try {
      await client.collection('dc_entries').getFirstListItem(client.filter('legacy_id = {:id}', { id: entry.id }));
      result.skipped++; continue;
    } catch (error) { if (!(error instanceof ClientResponseError) || error.status !== 404) throw error; }
    const values = { legacy_id: entry.id, name: entry.name, games: entry.games, legacy_created_at: new Date(entry.createdAt).toISOString(), photo_url: '' };
    if (entry.photo) {
      const match = entry.photo.match(/^data:(image\/(jpeg|png|webp));base64,(.*)$/s);
      if (match) values.photo = new File([Buffer.from(match[3], 'base64')], `retrato.${match[2] === 'jpeg' ? 'jpg' : match[2]}`, { type: match[1] });
      else values.photo_url = entry.photo;
    }
    await client.collection('dc_entries').create(values);
    result.created++;
  }
  return result;
}

async function run() {
  try { process.loadEnvFile(path.join(projectRoot, '.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const filename = path.resolve(process.argv[2] || path.join(process.env.LEGACY_DATA_DIR || process.env.DATA_DIR || path.join(projectRoot, 'data'), 'entries.json'));
  let entries;
  try { entries = await readLegacyEntries(filename); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    console.log('Nenhum entries.json antigo encontrado. Nada a importar.'); return;
  }
  if (!entries.length) { console.log('O arquivo antigo está vazio. Nada a importar.'); return; }
  const url = process.env.POCKETBASE_URL, email = process.env.POCKETBASE_ADMIN_EMAIL, password = process.env.POCKETBASE_ADMIN_PASSWORD;
  if (!url || !email || !password) throw new Error('Para importar, defina POCKETBASE_URL, POCKETBASE_ADMIN_EMAIL e POCKETBASE_ADMIN_PASSWORD apenas neste comando.');
  const client = new PocketBase(url, new BaseAuthStore()); client.autoCancellation(false);
  try {
    await client.collection('_superusers').authWithPassword(email, password);
    const result = await importLegacyEntries(client, entries);
    console.log(`${result.created} listas importadas; ${result.skipped} já existentes. Links antigos e arquivo original preservados.`);
  } finally { client.authStore.clear(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await run().catch(error => { console.error(error instanceof ClientResponseError ? 'A importação falhou. Confira o acesso e os dados no PocketBase; execute novamente para continuar.' : error.message); process.exitCode = 1; });
}
