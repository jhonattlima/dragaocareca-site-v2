import type { APIRoute } from 'astro';
import { releaseHealth } from '../../../../compartilhado/release.ts';

// The container's health check: answers without calling the episodes API or the Guild.
export const GET: APIRoute = () => releaseHealth('site-v2');
