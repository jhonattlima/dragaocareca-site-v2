import type { APIRoute, APIContext } from 'astro';
import { json } from '../../../../lib/admin';
import { parseEntry } from '../../../../lib/entry-parse';
import { deleteEntry, updateEntry } from '../../../../lib/store';
import { contextSession } from '../../../../portal/server';
import { backendError } from '../../../../lib/pocketbase';

async function administrator(context: APIContext) {
  const session = await contextSession(context);
  return session.profile?.role === 'admin' && session.profile.status === 'active' ? session.db?.client : null;
}
async function remove(context: APIContext) {
  const client = await administrator(context);
  if (!client) return json({ error: 'Não autorizado.' }, 401);
  if (!context.params.id) return json({ error: 'Falta o identificador.' }, 400);
  try { return await deleteEntry(context.params.id, client) ? json({ ok: true }) : json({ error: 'Lista não encontrada.' }, 404); }
  catch (error) { const result = backendError(error); return json({ error: result.message }, result.status || 503); }
}
export const PATCH: APIRoute = async context => {
  const client = await administrator(context);
  if (!client) return json({ error: 'Não autorizado.' }, 401);
  if (!context.params.id) return json({ error: 'Falta o identificador.' }, 400);
  let body: unknown;
  try { body = await context.request.json(); } catch { return json({ error: 'Pergaminho ilegível.' }, 400); }
  const parsed = parseEntry(body);
  if ('error' in parsed) return json({ error: parsed.error }, 400);
  try {
    const entry = await updateEntry(context.params.id, parsed, client);
    return entry ? json({ entry }) : json({ error: 'Lista não encontrada.' }, 404);
  } catch (error) { const result = backendError(error); return json({ error: result.message }, result.status || 503); }
};
export const POST: APIRoute = async context => {
  let body: { action?: string };
  try { body = await context.request.json(); } catch { return json({ error: 'Pedido de exclusão ilegível.' }, 400); }
  if (body?.action !== 'delete') return json({ error: 'Pedido de exclusão inválido.' }, 400);
  return remove(context);
};
export const DELETE: APIRoute = remove;
