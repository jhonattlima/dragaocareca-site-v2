import type {APIRoute} from 'astro';
import {contextSession,portalClient} from '../../portal/server';
import {sameOrigin} from '../../portal/domain';
export const POST:APIRoute=async context=>{
 if(!sameOrigin(context.request))return new Response('',{status:403});
 const {profile}=await contextSession(context),client=portalClient(context.request);if(!profile||!client)return new Response('',{status:401});
 if(Number(context.request.headers.get('content-length')||0)>8192)return new Response('',{status:413});
 const base=context.locals.guild?.guildBase??'/membros';
 try{const form=await context.request.formData(),kind=form.get('kind');const body=kind==='date'?{md:form.get('month')&&form.get('day')?String(form.get('month')).padStart(2,'0')+'-'+String(form.get('day')).padStart(2,'0'):String(form.get('md')||''),hidden:form.get('hidden')==='on'}:{recipient:String(form.get('recipient')||''),body:String(form.get('body')||''),remove:String(form.get('remove')||'')};await client.send(`/api/dc/birthdays/${kind==='date'?'date':'wish'}`,{method:'POST',body});return context.redirect(`${base}/aniversarios?salvo=1`,303);}catch{return context.redirect(`${base}/aniversarios?erro=1`,303);}
};
