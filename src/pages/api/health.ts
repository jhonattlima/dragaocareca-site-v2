import type { APIRoute } from 'astro';
import { releaseHealth } from '../../../compartilhado/release.ts';

// One health/release identity now covers the public Site and Guild pages.
export const GET: APIRoute = () => releaseHealth('site-v2');
