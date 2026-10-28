import type { APIRoute } from 'astro';
import { portalClient, contextSession } from '../../../../portal/server';
export const GET: APIRoute = async context => {
  const {profile}=await contextSession(context);const client=portalClient(context.request);
  if(!profile || !client)return new Response('',{status:401});
  try {
    const row=await client.collection('dc_fruit_photos').getOne(context.params.id!);
    const token=await client.files.getToken();
    const image=await fetch(client.files.getURL(row,row.photo,{token}));
    if(!image.ok)return new Response('',{status:404});
    return new Response(image.body,{headers:{'Content-Type':image.headers.get('content-type')||'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  } catch { return new Response('',{status:404}); }
};
