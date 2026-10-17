import type { APIRoute } from 'astro';
import { backendConfig } from '../../../../../lib/pocketbase';

// This route serves only the public image collections, never arbitrary backend paths.
export const GET: APIRoute = async ({ params }) => {
  const { collection, record, filename } = params;
  if (!['dc_profiles', 'dc_entries', 'dc_achievements', 'dc_films'].includes(collection ?? '') || !/^[a-z0-9]{15}$/.test(record ?? '') || !filename || !/^[a-zA-Z0-9_.-]+$/.test(filename)) return new Response(null, { status: 404 });
  const { url } = backendConfig();
  if (!url) return new Response(null, { status: 503 });
  try {
    const response = await fetch(`${url}/api/files/${collection}/${record}/${encodeURIComponent(filename)}`, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    const type = response.headers.get('content-type') ?? '';
    if (!response.ok || !/^image\/(jpeg|png|webp)\b/.test(type)) return new Response(null, { status: 404 });
    return new Response(response.body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  } catch { return new Response(null, { status: 503 }); }
};
