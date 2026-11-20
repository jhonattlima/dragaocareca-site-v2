import type { APIRoute } from 'astro';

// The container's health check: answers without calling the episodes API or the Guild.
export const GET: APIRoute = () => new Response('ok', { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
