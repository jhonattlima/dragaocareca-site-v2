import type { APIRoute } from 'astro';
import { addEntry, listEntries } from '../../lib/store';
import { parseEntry } from '../../lib/entry-parse';
import { json } from '../../lib/admin';

export const prerender = false;

export const GET: APIRoute = async () => {
  const entries = await listEntries();
  return json({ entries });
};

export const POST: APIRoute = async ({ request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Pergaminho ilegível.' }, 400);
  }

  const parsed = parseEntry(body);
  if ('error' in parsed) {
    return json({ error: parsed.error }, 400);
  }

  const entry = await addEntry(parsed);
  return json({ entry }, 201);
};
