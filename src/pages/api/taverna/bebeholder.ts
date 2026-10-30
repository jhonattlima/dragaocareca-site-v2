import type { APIRoute } from 'astro';
import { contextSession, portalClient, privateHeaders } from '../../../portal/server';
import { sameOrigin } from '../../../portal/domain';

// A cuddle for the Taverna's bebeholder: the first of the day pays 1 XP (the hook keeps the daily log).
export const POST: APIRoute = async context => {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8' });
  privateHeaders(headers);
  if (!sameOrigin(context.request)) return new Response(JSON.stringify({ xp: 0 }), { status: 403, headers });
  const { profile } = await contextSession(context); const client = portalClient(context.request);
  if (!profile || !client) return new Response(JSON.stringify({ xp: 0 }), { status: 401, headers });
  try {
    const result = await client.send<{ xp: number }>('/api/dc/taverna/bebeholder', { method: 'POST' });
    return new Response(JSON.stringify({ xp: Number(result?.xp) || 0 }), { headers });
  } catch { return new Response(JSON.stringify({ xp: 0 }), { status: 502, headers }); }
};
