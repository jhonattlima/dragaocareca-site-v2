import type { APIRoute } from 'astro';
import { json } from '../../../lib/admin';
export const POST: APIRoute = async () => json({ error: 'Entre com sua conta Google em /login.' }, 403);
