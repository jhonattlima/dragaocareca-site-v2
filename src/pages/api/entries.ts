import type { APIRoute } from 'astro';
import { addEntry, listEntries } from '../../lib/store';
import { parseEntry } from '../../lib/entry-parse';
import { json } from '../../lib/admin';
import { contextSession } from '../../portal/server';
import { backendError } from '../../lib/pocketbase';

export const GET: APIRoute = async () => {
  try { return json({ entries: await listEntries() }); }
  catch { return json({ error: 'Não foi possível carregar as listas.' }, 503); }
};
export const POST: APIRoute = async context => {
  const { db, profile } = await contextSession(context);
  if (!db) return json({ error: 'O acesso de membros ainda não está disponível.' }, 503);
  if (!profile || profile.status !== 'active' || profile.role === 'pending') return json({ error: 'Entre com uma conta aprovada da Guilda para publicar.' }, 401);
  let body: unknown;
  try { body = await context.request.json(); } catch { return json({ error: 'Pergaminho ilegível.' }, 400); }
  const parsed = parseEntry(body);
  if ('error' in parsed) return json({ error: parsed.error }, 400);
  try { return json({ entry: await addEntry(parsed, db.client) }, 201); }
  catch (error) { const result = backendError(error); return json({ error: result.message }, result.status || 503); }
};
