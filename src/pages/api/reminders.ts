import type { APIRoute } from 'astro';
import { portalClient, contextSession } from '../../portal/server';
import { sameOrigin } from '../../portal/domain';
export const GET:APIRoute=async context=>{
 const {profile}=await contextSession(context),client=portalClient(context.request);
 if(!profile||!client)return Response.json({error:'Entre na Guilda.'},{status:401});
 try{const data=await client.send<Record<string,unknown>>('/notifications/preferences',{method:'GET'});return Response.json({...data,publicKey:process.env.WEB_PUSH_PUBLIC_KEY||'',pushReady:!!(process.env.WEB_PUSH_PUBLIC_KEY&&process.env.WEB_PUSH_PRIVATE_KEY&&process.env.PUSH_DISPATCH_SECRET&&process.env.WEB_PUSH_SUBJECT)},{headers:{'Cache-Control':'private, no-store'}});}catch{return Response.json({error:'Lembretes indisponíveis.'},{status:503});}
};
export const POST:APIRoute=async context=>{
 if(!sameOrigin(context.request))return new Response('',{status:403});
 const {profile}=await contextSession(context),client=portalClient(context.request);if(!profile||!client)return new Response('',{status:401});
 if(Number(context.request.headers.get('content-length')||0)>8192)return new Response('',{status:413});
 try{const body=await context.request.json();await client.send<Record<string,unknown>>('/notifications/preferences',{method:'POST',body:{...body,origin:new URL(context.request.url).origin}});return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'Não foi possível salvar a preferência.'},{status:400});}
};
