import type { APIRoute } from 'astro';
import { serveBackstageGame } from '../../../arcade/backstage';
import game from '../../../arcade/dragao-hero.html?raw';

export const GET: APIRoute = context => serveBackstageGame(context, 'dragao-hero-haq2ck2ijm', game);
