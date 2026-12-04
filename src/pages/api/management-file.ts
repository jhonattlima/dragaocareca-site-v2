import type {APIRoute} from 'astro';
import {contextSession,portalClient} from '../../portal/server';
import {memberFile} from '../../portal/files';
export const GET:APIRoute=async context=>{
 const collection=context.url.searchParams.get('collection'),id=context.url.searchParams.get('id')??'';
 if(!['dc_manual_quests','dc_manual_submissions'].includes(collection??'')||!/^[a-z0-9]{15}$/.test(id))return new Response('',{status:404});
 const {profile}=await contextSession(context),client=portalClient(context.request);if(!profile||!client)return new Response('',{status:401});
 try{const resource=collection==='dc_manual_quests'?'/quests/manual/':'/quests/submissions/';const row=await client.send<{photo_file_id?:string;image_file_id?:string}>(resource+encodeURIComponent(id));return memberFile(context,row.photo_file_id??row.image_file_id??'');}catch{return new Response('',{status:404});}
};
