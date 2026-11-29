import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import webpush from 'web-push';
import { backendConfig } from '../../../lib/pocketbase';
let sending=false;
export const POST:APIRoute=async({request})=>{
 const secret=process.env.PUSH_DISPATCH_SECRET||'',value=request.headers.get('X-Guild-Dispatch')||'';
 if(secret.length<32||Buffer.byteLength(secret)!==Buffer.byteLength(value)||!timingSafeEqual(Buffer.from(secret),Buffer.from(value)))return new Response('',{status:403});
 const publicKey=process.env.WEB_PUSH_PUBLIC_KEY,privateKey=process.env.WEB_PUSH_PRIVATE_KEY,subject=process.env.WEB_PUSH_SUBJECT;
 if(!publicKey||!privateKey||!subject)return Response.json({error:'Configure Web Push.'},{status:503});
 if(sending)return Response.json({busy:true});sending=true;
 try{
  const api=async(body:object)=>{const r=await fetch(`${backendConfig().url.replace(/\/$/,'')}/internal/notifications/dispatch`,{method:'POST',headers:{'Content-Type':'application/json','X-Guild-Dispatch':secret},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('dispatcher');return r.json();};
  const {jobs}=await api({});let sent=0;
  await Promise.all(jobs.map(async(job:any)=>{
   let ok=false,expired=false;
   try{const endpoint=new URL(job.subscription.endpoint);if(endpoint.protocol!=='https:'||!/(^|\.)(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(endpoint.hostname))throw Error('endpoint');await webpush.sendNotification(job.subscription,JSON.stringify(job.payload),{vapidDetails:{subject,publicKey,privateKey},TTL:4*3600,timeout:10000});ok=true;sent++;}catch(err:any){expired=err?.statusCode===404||err?.statusCode===410;}
   await api({ack:{id:job.id,lease:job.lease,sent:ok,expired,error:ok?undefined:'delivery_failed'}});
  }));return Response.json({sent});
 }catch{return Response.json({error:'Envio temporariamente indisponível.'},{status:503});}finally{sending=false;}
};
