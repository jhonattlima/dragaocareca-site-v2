// The episode covers, resized: /api/art/episode/<id> in both apps (each has a one-line route that re-exports GET).
import type { APIRoute } from 'astro';
import { ART_WIDTHS } from './art';
import { remoteCover } from './episodes';

// Resizes official episode covers (2500px) into small WebP
// files and keeps the most recent ones in memory.
const MAX_ENTRIES = 300;
const memory = new Map<string, Uint8Array>();
const pending = new Map<string, Promise<Uint8Array | null>>();

function source(kind?: string, key?: string) {
  if (kind === 'episode' && key && /^\d{1,6}$/.test(key)) return remoteCover(Number(key));
  return null;
}

async function render(url: string, width: number): Promise<Uint8Array | null> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10000), redirect: 'error' });
  if (!response.ok || !/^image\//.test(response.headers.get('content-type') ?? '')) return null;
  const input = Buffer.from(await response.arrayBuffer());
  try {
    const { default: sharp } = await import('sharp');
    return new Uint8Array(await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality: 74 }).toBuffer());
  } catch {
    return new Uint8Array(input);
  }
}

export const GET: APIRoute = async ({ params, url }) => {
  const remote = await Promise.resolve(source(params.kind, params.key)).catch(() => null);
  const requested = Number(url.searchParams.get('w') ?? 480);
  const width = ART_WIDTHS.find(value => value >= requested) ?? ART_WIDTHS[ART_WIDTHS.length - 1];
  if (!remote) return new Response(null, { status: 404 });
  const id = `${remote}@${width}`;
  let body = memory.get(id);
  if (!body) {
    let job = pending.get(id);
    if (!job) {
      job = render(remote, width).catch(() => null).finally(() => pending.delete(id));
      pending.set(id, job);
    }
    const result = await job;
    if (!result) return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    body = result;
    memory.set(id, body);
    if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value!);
  }
  return new Response(body as BodyInit, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400', 'X-Content-Type-Options': 'nosniff' } });
};
