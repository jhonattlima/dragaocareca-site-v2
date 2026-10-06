import type { APIRoute } from 'astro';
import { adminConfigured, isAdminRequest, json } from '../../../lib/admin';

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  return json({
    configured: adminConfigured(),
    ok: await isAdminRequest(request, cookies),
  });
};
