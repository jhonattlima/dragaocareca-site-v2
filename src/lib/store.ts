import type PocketBase from 'pocketbase';
import { ClientResponseError, type RecordModel } from 'pocketbase';
import { backendClient, mediaPath } from './pocketbase';
import { parseEntry } from './entry-parse';
import type { Game, MemberEntry } from './types';

function entry(row: RecordModel): MemberEntry {
  const parsed = parseEntry({ name: row.name, games: row.games });
  if ('error' in parsed) throw new Error(parsed.error);
  return { id: row.legacy_id || row.id, name: parsed.name, games: parsed.games, photo: row.photo ? mediaPath('dc_entries', row.id, row.photo) : row.photo_url || null, createdAt: row.legacy_created_at || row.created };
}
async function find(client: PocketBase, id: string) {
  try { return await client.collection('dc_entries').getFirstListItem(client.filter('id = {:id} || legacy_id = {:id}', { id })); }
  catch (error) { if (error instanceof ClientResponseError && error.status === 404) return null; throw error; }
}
export async function listEntries(client = backendClient()): Promise<MemberEntry[]> {
  if (!client) return [];
  return (await client.collection('dc_entries').getFullList({ sort: '-created' })).map(entry).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
export async function getEntry(id: string, client = backendClient()): Promise<MemberEntry | null> {
  if (!client) return null;
  const row = await find(client, id); return row ? entry(row) : null;
}
export function entryValues(input: { name: string; photo?: string | null; games: Game[] }) {
  const values: Record<string, unknown> = { name: input.name.trim(), games: input.games };
  if (!input.photo) { values.photo = ''; values.photo_url = ''; }
  else if (input.photo.startsWith('data:image/')) {
    const match = input.photo.match(/^data:(image\/(jpeg|png|webp));base64,(.*)$/s);
    if (!match) throw new Error('Retrato inválido.');
    values.photo = new File([Buffer.from(match[3], 'base64')], `retrato.${match[2] === 'jpeg' ? 'jpg' : match[2]}`, { type: match[1] });
    values.photo_url = '';
  } else if (!input.photo.startsWith('/api/media/dc_entries/')) { values.photo = ''; values.photo_url = input.photo; }
  return values;
}
export async function addEntry(input: { name: string; photo?: string | null; games: Game[] }, client: PocketBase): Promise<MemberEntry> {
  return entry(await client.collection('dc_entries').create({ ...entryValues(input), owner: client.authStore.record?.id }));
}
export async function updateEntry(id: string, input: { name: string; photo?: string | null; games: Game[] }, client: PocketBase): Promise<MemberEntry | null> {
  const row = await find(client, id); return row ? entry(await client.collection('dc_entries').update(row.id, entryValues(input))) : null;
}
export async function deleteEntry(id: string, client: PocketBase): Promise<boolean> {
  const row = await find(client, id); return row ? client.collection('dc_entries').delete(row.id) : false;
}
