import type { APIRoute } from 'astro';
import { isAdminRequest, json } from '../../../../lib/admin';
import { parseEntry } from '../../../../lib/entry-parse';
import { deleteEntry, updateEntry } from '../../../../lib/store';

export const prerender = false;

export const PATCH: APIRoute = async ({ params, request }) => {
  if (!isAdminRequest(request)) return json({ error: 'Não autorizado.' }, 401);
  const id = params.id;
  if (!id) return json({ error: 'Falta o identificador.' }, 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Pergaminho ilegível.' }, 400);
  }

  const parsed = parseEntry(body);
  if ('error' in parsed) return json({ error: parsed.error }, 400);

  const entry = await updateEntry(id, parsed);
  if (!entry) return json({ error: 'Lista não encontrada.' }, 404);
  return json({ entry });
};

export const DELETE: APIRoute = async ({ params, request }) => {
  if (!isAdminRequest(request)) return json({ error: 'Não autorizado.' }, 401);
  const id = params.id;
  if (!id) return json({ error: 'Falta o identificador.' }, 400);
  const removed = await deleteEntry(id);
  if (!removed) return json({ error: 'Lista não encontrada.' }, 404);
  return json({ ok: true });
};
