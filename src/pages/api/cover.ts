import type { APIRoute } from 'astro';

export const prerender = false;

const ALLOWED = [
  /(^|\.)steamstatic\.com$/i,
  /(^|\.)steamcdn-a\.akamaihd\.net$/i,
  /(^|\.)akamaihd\.net$/i,
  /(^|\.)akamai\.steamstatic\.com$/i,
  /(^|\.)gamebrain\.co$/i,
  /(^|\.)rawg\.io$/i,
  /(^|\.)giantbomb\.com$/i,
  /(^|\.)igdb\.com$/i,
  /(^|\.)images\.igdb\.com$/i,
];

function allowedHost(hostname: string): boolean {
  return ALLOWED.some((rule) => rule.test(hostname));
}

export const GET: APIRoute = async ({ url }) => {
  const raw = url.searchParams.get('u') ?? '';
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response('URL inválida.', { status: 400 });
  }

  if (target.protocol !== 'https:' || !allowedHost(target.hostname)) {
    return new Response('Capa não permitida.', { status: 400 });
  }

  try {
    const response = await fetch(target, {
      signal: AbortSignal.timeout(4500),
      headers: {
        Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
        'User-Agent': 'TavernaTop5/1.0 (guild cover proxy)',
      },
    });
    if (!response.ok) return new Response('Capa indisponível.', { status: 404 });
    const type = response.headers.get('content-type') ?? '';
    if (!type.startsWith('image/')) return new Response('Arquivo inválido.', { status: 400 });
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 2_000_000) return new Response('Capa grande demais.', { status: 400 });
    return new Response(bytes, {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return new Response('Capa indisponível.', { status: 502 });
  }
};
