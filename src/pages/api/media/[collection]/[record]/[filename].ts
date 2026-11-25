import type { APIRoute } from 'astro';
import { GuildApiClient, guildBackendConfig } from '../../../../../lib/guild-api';

// Preserve previously shared public image URLs through an allowlisted canonical API lookup.
export const GET: APIRoute = async ({ params }) => {
  const { collection, record, filename } = params;
  if (!['dc_profiles', 'dc_entries', 'dc_achievements', 'dc_films'].includes(collection ?? '') || !/^[a-z0-9]{15}$/.test(record ?? '') || !filename || !/^[a-zA-Z0-9_.-]{1,255}$/.test(filename)) return new Response(null, { status: 404 });
  try {
    const client=new GuildApiClient(guildBackendConfig().url);
    const file=await client.send<{id:string}>(`/public/legacy-images/${collection}/${record}/${encodeURIComponent(filename)}`);
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(file.id))return new Response(null,{status:404});
    const response=await fetch(client.base+'/public/files/'+encodeURIComponent(file.id),{signal:AbortSignal.timeout(5000),redirect:'error'});
    const type=response.headers.get('content-type')??'';
    if(!response.ok||!/^image\/(jpeg|png|webp)\b/.test(type))return new Response(null,{status:404});
    return new Response(response.body,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
  }catch{return new Response(null,{status:404});}
};
