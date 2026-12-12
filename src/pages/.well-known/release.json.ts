import type { APIRoute } from 'astro';

export const GET: APIRoute = () => new Response(JSON.stringify({ sha: process.env.RELEASE_SHA ?? 'unknown' }), {
  status: 200,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, max-age=0' },
});
