import type { APIRoute } from 'astro';
import { formatDate, listEpisodes, searchEpisodes } from '@compartilhado/episodes';

// Episode search for the Guild's player pill: public data, the same the /podcast page shows.
export const GET: APIRoute = async context => {
  const query = (context.url.searchParams.get('q') ?? '').slice(0, 80);
  const site = context.locals.guild?.siteBase ?? '';
  try {
    const episodes = searchEpisodes(await listEpisodes(), query).slice(0, 20).map(episode => ({
      id: String(episode.id), number: episode.number ? String(episode.number) : '', title: episode.title,
      series: episode.series?.name ?? '', date: formatDate(episode.date, 'short'), audio: episode.audio,
      cover: `${episode.cover}?w=480`, thumb: `${episode.cover}?w=120`, href: `${site}/podcast/${episode.id}`,
    }));
    return new Response(JSON.stringify({ episodes }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' } });
  } catch {
    return new Response(JSON.stringify({ episodes: [], error: 'Os episódios não carregaram agora.' }), { status: 503, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  }
};
