import type {APIRoute} from 'astro';
import {contextSession,portalClient} from '../../../../portal/server';
import {memberFile} from '../../../../portal/files';
export const GET:APIRoute=async context=>{
 const {profile}=await contextSession(context),client=portalClient(context.request);
 if(!profile||!client)return new Response('',{status:401});
 try{const record=await client.send<{photo_file_id:string}>('/quests/health/'+encodeURIComponent(context.params.id??''));return memberFile(context,record.photo_file_id);}catch{return new Response('',{status:404});}
};
