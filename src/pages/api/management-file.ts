import type {APIRoute} from 'astro';import {contextSession,portalClient} from '../../portal/server';
export const GET:APIRoute=async context=>{
 const collection=context.url.searchParams.get('collection')||'',id=context.url.searchParams.get('id')||'';
 if(!['dc_manual_quests','dc_manual_submissions'].includes(collection)||!/^[a-z0-9]{15}$/.test(id))return new Response('',{status:404});
 const{profile}=await contextSession(context),client=portalClient(context.request);if(!profile||!client)return new Response('',{status:401});
 try{const record=await client.collection(collection).getOne(id);if(collection==='dc_manual_submissions'&&profile.role!=='admin'&&record.profile_id!==profile.id)return new Response('',{status:403});const filename=collection==='dc_manual_quests'?record.image:record.photo;if(!filename)return new Response('',{status:404});const token=await client.files.getToken();const r=await fetch(client.files.getURL(record,filename,{token}));if(!r.ok)return new Response('',{status:404});return new Response(r.body,{headers:{'Content-Type':r.headers.get('content-type')||'image/webp','Cache-Control':'private, max-age=300','X-Content-Type-Options':'nosniff'}});}catch{return new Response('',{status:404});}
};
