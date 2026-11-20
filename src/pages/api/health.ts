import type { APIRoute } from 'astro';

// The container's health check. A route of its own: the root redirects to the public site, which is
// another deploy, and the check must not depend on it.
export const GET: APIRoute = () => new Response('ok', { headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' } });
