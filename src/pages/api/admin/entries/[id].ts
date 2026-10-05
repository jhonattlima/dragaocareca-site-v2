import type { APIRoute } from 'astro';
import { isAdminRequest, json } from '../../../../lib/admin';
import { parseEntry } from '../../../../lib/entry-parse';
import { deleteEntry, updateEntry } from '../../../../lib/store';

export const prerender = false;

async function remove(id: string | undefined) {
  if (!id) return json({ error: 'Falta o identificador.' }, 400);
  const removed = await deleteEntry(id);
  if (!removed) return json({ error: 'Lista não encontrada.' }, 404);
  return json({ ok: true });
}

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  if (!await isAdminRequest(request, cookies)) return json({ error: 'Não autorizado.' }, 401);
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

export const POST: APIRoute = async ({ params, request, cookies }) => {
  if (!await isAdminRequest(request, cookies)) return json({ error: 'Não autorizado.' }, 401);

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Pedido de exclusão ilegível.' }, 400);
  }

  if (!body || typeof body !== 'object' || (body as { action?: unknown }).action !== 'delete') {
    return json({ error: 'Pedido de exclusão inválido.' }, 400);
  }

  return remove(params.id);
};

export const DELETE: APIRoute = async ({ params, request, cookies }) => {
  if (!await isAdminRequest(request, cookies)) return json({ error: 'Não autorizado.' }, 401);
  return remove(params.id);
};
