import type { APIRoute } from 'astro';
import { portalClient, contextSession } from '../../portal/server';
import { sameOrigin } from '../../portal/domain';
import { GuildApiError } from '../../lib/guild-api';
export const GET:APIRoute=async context=>{
 const {profile}=await contextSession(context),client=portalClient(context.request);
 if(!profile||!client)return Response.json({error:'Entre na Guilda.'},{status:401});
 try{const data=await client.send<Record<string,unknown>>('/notifications/preferences',{method:'GET'});return Response.json({...data,publicKey:process.env.WEB_PUSH_PUBLIC_KEY||'',pushReady:!!(process.env.WEB_PUSH_PUBLIC_KEY&&process.env.WEB_PUSH_PRIVATE_KEY&&process.env.PUSH_DISPATCH_SECRET&&process.env.WEB_PUSH_SUBJECT)},{headers:{'Cache-Control':'private, no-store'}});}catch{return Response.json({error:'Lembretes indisponíveis.'},{status:503});}
};
export const POST:APIRoute=async context=>{
 if(!sameOrigin(context.request))return Response.json({error:'Origem inválida.',code:'invalid_origin'},{status:403,headers:{'Cache-Control':'no-store'}});
 const {profile}=await contextSession(context),client=portalClient(context.request);if(!profile||!client)return Response.json({error:'Sua sessão terminou. Entre novamente para ativar as notificações.',code:'member_authentication_required'},{status:401,headers:{'Cache-Control':'no-store'}});
 if(Number(context.request.headers.get('content-length')||0)>8192)return new Response('',{status:413});
 try{const body=await context.request.json();await client.send<Record<string,unknown>>('/notifications/preferences',{method:'POST',body:{...body,origin:new URL(context.request.url).origin}});return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});}catch(error){
  if(error instanceof GuildApiError){const code=String(error.response.code||'notification_save_failed');const message=error.status===401?'Sua sessão terminou. Entre novamente para ativar as notificações.':code==='notification_origin_not_allowed'?'A origem deste site precisa ser habilitada para notificações pela equipe.':code==='push_device_limit'?'Você já ativou o limite de aparelhos. Desative um antigo e tente novamente.':'Não foi possível salvar a preferência. Tente novamente.';return Response.json({error:message,code},{status:error.status,headers:{'Cache-Control':'no-store'}});}
  if(error instanceof SyntaxError)return Response.json({error:'Os dados da inscrição são inválidos. Tente ativar novamente.',code:'invalid_notification_data'},{status:400,headers:{'Cache-Control':'no-store'}});
  return Response.json({error:'As notificações estão indisponíveis no momento. Tente novamente.',code:'notification_unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 }
};
