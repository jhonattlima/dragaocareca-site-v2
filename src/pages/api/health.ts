import type { APIRoute } from 'astro';
import { releaseHealth } from '../../../compartilhado/release.ts';

// The container's health check. A route of its own: the root redirects to the public site, which is
// another deploy, and the check must not depend on it.
export const GET: APIRoute = () => releaseHealth('guild-v2');
