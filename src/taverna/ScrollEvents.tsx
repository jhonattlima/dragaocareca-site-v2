import {useEffect,useRef,useState} from 'react';
type Event={id:string;title:string;start:number;end:number;state:string;found:number;total:number;serverNow:number};
function EventBadge({event:e,now,clock,base}:{event:Event;now:number;clock:(at:number)=>string;base:string}){
 const[expanded,setExpanded]=useState(true),[intro,setIntro]=useState(true),details='scroll-event-'+e.id;
 useEffect(()=>{if(!intro)return;const timer=setTimeout(()=>setExpanded(false),6000);return()=>clearTimeout(timer);},[intro]);
 const label=now<e.start?'Começa em':'Termina em';
 return <div className="scroll-event" onFocusCapture={()=>setIntro(false)} onPointerDown={()=>setIntro(false)}>
  <button type="button" className="scroll-event-toggle" aria-expanded={expanded} aria-controls={details} aria-label={e.title+': '+e.found+' de '+e.total+' pergaminhos. '+(expanded?'Recolher':'Ver detalhes')} onClick={()=>{setIntro(false);setExpanded(v=>!v);}}><span aria-hidden="true">⏳</span><time>{clock(now<e.start?e.start:e.end)}</time><span>{e.found}/{e.total} 📜</span><span aria-hidden="true">{expanded?'▴':'▾'}</span></button>
  {expanded&&<article id={details} className="scroll-event-info"><strong>{e.title}</strong><span>{label} {clock(now<e.start?e.start:e.end)}</span><a href={base+'/pergaminhos'}>Meus pergaminhos →</a><button type="button" onClick={()=>setExpanded(false)}>Minimizar</button></article>}
 </div>;
}
export default function ScrollEvents({finds,onClose,onSave,onRefresh,base}:{finds:any[];onClose():void;onSave(id:string):void;onRefresh:number;base:string}){
 const dialog=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!finds.length)return;const previous=document.activeElement as HTMLElement|null;dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();return()=>previous?.focus();},[finds.length]);
 const[events,setEvents]=useState<Event[]>([]),[offset,setOffset]=useState(0),[now,setNow]=useState(Date.now());
 useEffect(()=>{let stopped=false;const refresh=async()=>{try{const r=await fetch('/api/management/events',{cache:'no-store'});if(r.ok){const rows=await r.json();if(!stopped){setEvents(rows);if(rows[0])setOffset(rows[0].serverNow-Date.now());}}}catch{}};refresh();const poll=setInterval(refresh,15000);return()=>{stopped=true;clearInterval(poll);};},[onRefresh]);
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t);},[]);
 const clock=(at:number)=>{const seconds=Math.max(0,Math.ceil((at-now-offset)/1000));return[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');};
 return <><div className="scroll-event-status" aria-label="Gincanas da Taverna">{events.map(e=><EventBadge key={e.id+e.state} event={e} now={now+offset} clock={clock} base={base}/>)}</div>{finds.length>0&&<div ref={dialog} className="taverna-dialog" role="dialog" aria-modal="true" aria-label="Pergaminho encontrado" onKeyDown={e=>{if(e.key==='Escape')onClose();if(e.key==='Tab'){const buttons=dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');if(!buttons?.length)return;const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}}><section className="scroll-found"><button autoFocus onClick={onClose} aria-label="Fechar pergaminho">×</button>{finds.map(f=><article key={f.id}><h2>{f.snapshot.title}</h2><p>Escrito por {f.snapshot.author}</p><p className="scroll-body">{f.snapshot.body}</p><small>{f.first?'Você foi o primeiro a encontrar!':'Descoberto por '+f.snapshot.discoverer} · +{f.xp} XP</small><div><button disabled={f.saved} onClick={()=>onSave(f.id)}>{f.saved?'Guardado':'Guardar no arquivo'}</button></div></article>)}<div><button type="button" onClick={onClose}>Voltar à Taverna</button></div></section></div>}</>;
}
