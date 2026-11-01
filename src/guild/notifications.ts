type Notice={id:string;title:string;body:string;path:string;at:number;read:boolean};
type Data={pushReady:boolean;publicKey:string;notifications:Notice[]};
let cleanup:()=>void=()=>{};
const stored=(key:string,fallback:any)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}};
const persist=(key:string,value:unknown)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{/* privacy mode can forbid storage */}};
export function mountNotifications(){
 cleanup();const root=document.querySelector<HTMLElement>('[data-guild-notifications]');if(!root||window.self!==window.top)return;
 const member=root.dataset.member!,base=root.dataset.base||'',seenKey='guilda-notices:'+member,inviteKey='guilda-push-invite:'+member;
 const seen=new Set<string>(stored(seenKey,[]));const host=root.querySelector<HTMLElement>('.guild-toasts')!;
 const dialog=root.querySelector<HTMLDialogElement>('dialog')!,status=root.querySelector<HTMLElement>('[data-invite-status]')!;
 const enable=root.querySelector<HTMLButtonElement>('[data-notification-enable]')!;
 let stopped=false,data:Data|undefined,asking=false,inviteTimer:ReturnType<typeof setTimeout>|undefined;
 const timers=new Set<ReturnType<typeof setTimeout>>();
 const toast=(n:Notice)=>{
  const article=document.createElement('article'),h=document.createElement('strong'),p=document.createElement('p'),a=document.createElement('a'),close=document.createElement('button');
  h.textContent=n.title;p.textContent=n.body;a.href=base+(['/taverna','/aniversarios','/quests'].includes(n.path)?n.path:'/quests');a.textContent=n.path==='/taverna'?'Entrar na Taverna →':n.path==='/aniversarios'?'Dar os parabéns →':'Ver missões →';close.textContent='×';close.setAttribute('aria-label','Dispensar notificação');close.onclick=()=>article.remove();article.append(h,p,a,close);host.append(article);
  while(host.children.length>3)host.firstElementChild?.remove();
  const t=setTimeout(()=>{article.remove();timers.delete(t);},15000);timers.add(t);
 };
 const read=async()=>{
  if(stopped||document.visibilityState==='hidden')return;
  try{const r=await fetch('/api/reminders',{cache:'no-store'});if(!r.ok||stopped)return;data=await r.json();if(stopped||!data)return;
   for(const n of [...data.notifications].reverse()){
    if(!seen.has(n.id)&&!n.read&&Number.isFinite(n.at)&&Date.now()-n.at>=0&&Date.now()-n.at<10*60000)toast(n);
    seen.add(n.id);
   }persist(seenKey,[...seen].slice(-150));
   const invited=stored(inviteKey,0);
   if(data.pushReady&&isSecureContext&&'Notification'in window&&'PushManager'in window&&'serviceWorker'in navigator&&Notification.permission==='default'&&Date.now()-Number(invited)>7*86400000&&!asking&&!inviteTimer){
    inviteTimer=setTimeout(()=>{inviteTimer=undefined;if(!stopped&&!document.querySelector('dialog[open],.taverna-dialog')){asking=true;dialog.showModal();}},5000);
   }
  }catch{/* The rest of the Guild remains usable when reminders are offline. */}
 };
 const later=()=>{persist(inviteKey,Date.now());dialog.close();asking=false;toast({id:'tiamat-later',title:'O Tiamat fez uma carinha triste…',body:'Tudo bem! Seus avisos continuam na aba Notificações. Ative neste aparelho quando quiser.',path:'/quests',at:Date.now(),read:false});};
 const activate=async()=>{
  if(!data?.pushReady)return;enable.disabled=true;
  try{
   const permission=await Notification.requestPermission();
   if(permission!=='granted'){status.textContent='O Tiamat fez uma carinha triste, mas tudo bem. Os avisos continuam no site. Você pode mudar a permissão nas configurações do navegador.';persist(inviteKey,Date.now());return;}
   await navigator.serviceWorker.register('/sw.js');const reg=await navigator.serviceWorker.ready;
   const raw=atob(data.publicKey.replace(/-/g,'+').replace(/_/g,'/'));const key=Uint8Array.from(raw,c=>c.charCodeAt(0));
   const subscription=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
   const r=await fetch('/api/reminders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription:subscription.toJSON()})});
   if(!r.ok)throw Error();persist(inviteKey,Date.now());dialog.close();asking=false;
   toast({id:'tiamat-enabled',title:'O Tiamat já pode chamar você!',body:'Este aparelho receberá os avisos da Guilda. As preferências ficam em Notificações.',path:'/quests',at:Date.now(),read:false});
  }catch{status.textContent='Não deu para ativar agora. Tente na aba Notificações. No iPhone, use o app adicionado à Tela de Início.';}finally{enable.disabled=false;}
 };
 root.querySelectorAll('[data-notification-later]').forEach(button=>button.addEventListener('click',later));
 dialog.addEventListener('cancel',e=>{e.preventDefault();later();});enable.addEventListener('click',activate);
 const check=()=>{void read();};const interval=setInterval(check,60000);document.addEventListener('visibilitychange',check);check();
 cleanup=()=>{stopped=true;clearInterval(interval);if(inviteTimer)clearTimeout(inviteTimer);for(const t of timers)clearTimeout(t);document.removeEventListener('visibilitychange',check);if(dialog.open)dialog.close();};
}
