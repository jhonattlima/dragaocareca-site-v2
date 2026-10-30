import {useEffect,useRef,useState} from 'react';
import {GESTURES,WHEEL_KEYS,EXTRA_KEYS,type Gesture} from '../../taverna/shared/gestures.ts';
import {radialGesture} from '../../taverna/shared/radial.ts';

const typing=()=>{const el=document.activeElement as HTMLElement|null;return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));};
export default function ActionWheel({open,onOpenChange,onUse,extras=EXTRA_KEYS}:{open:boolean;onOpenChange(open:boolean):void;onUse(action:Gesture):void;extras?:Gesture[]}){
 const host=useRef<HTMLDivElement>(null),held=useRef(false),selected=useRef<Gesture|null>(null);
 const [active,setActive]=useState<Gesture|null>(null);
 const update=(value:Gesture|null)=>{selected.current=value;setActive(value);};
 useEffect(()=>{if(!open){held.current=false;selected.current=null;setActive(null);}},[open]);
 useEffect(()=>{
  const down=(event:KeyboardEvent)=>{
   if(event.code==='Escape'){held.current=false;update(null);onOpenChange(false);return;}
   if(event.code!=='KeyT' || event.repeat || typing() || document.querySelector('.taverna-dialog'))return;
   event.preventDefault();held.current=true;update(null);onOpenChange(true);
  };
  const up=(event:KeyboardEvent)=>{
   if(event.code!=='KeyT' || !held.current)return;
   event.preventDefault();held.current=false;
   const action=selected.current;onOpenChange(false);update(null);if(action)onUse(action);
  };
  const cancel=()=>{held.current=false;update(null);onOpenChange(false);};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',cancel);
  return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',cancel);};
 },[onOpenChange,onUse]);
 if(!open)return null;
 const use=(action:Gesture)=>{held.current=false;onOpenChange(false);update(null);onUse(action);};
 return <div className="taverna-wheel-veil" onPointerMove={event=>{const b=host.current?.getBoundingClientRect();if(b&&Math.abs(b.width-b.height)<20)update(radialGesture(event.clientX-b.x-b.width/2,event.clientY-b.y-b.height/2,b.width/2));}} onPointerDown={event=>{if(event.target===event.currentTarget){held.current=false;onOpenChange(false);}}}>
  <section className="taverna-wheel" ref={host} role="menu" aria-label="Roda de ações" onPointerDown={event=>{const b=host.current!.getBoundingClientRect();if(!held.current && Math.hypot(event.clientX-b.x-b.width/2,event.clientY-b.y-b.height/2)<38)onOpenChange(false);}}
   onPointerMove={event=>{const b=host.current!.getBoundingClientRect();if(Math.abs(b.width-b.height)<20)update(radialGesture(event.clientX-b.x-b.width/2,event.clientY-b.y-b.height/2,b.width/2));}}>
   <div className="taverna-wheel-center" onPointerEnter={()=>update(null)} aria-live="polite"><b>{active?GESTURES[active].label:'Ações'}</b><span>{held.current?'Solte T para usar':'Toque numa ação'}</span><small>Centro ou Esc cancela</small></div>
   {WHEEL_KEYS.map((key,index)=>{const a=index/WHEEL_KEYS.length*Math.PI*2-Math.PI/2;return <button key={key} type="button" role="menuitem"
    className={active===key?'is-selected':''} style={{left:`${50+Math.cos(a)*37}%`,top:`${50+Math.sin(a)*37}%`}}
    aria-label={GESTURES[key].label} onPointerEnter={()=>update(key)} onFocus={()=>update(key)} onClick={()=>use(key)}>
    <span aria-hidden="true">{GESTURES[key].emoji}</span><small>{GESTURES[key].label}</small></button>;})}
  </section>
  <div className="taverna-extra-actions" role="group" aria-label="Mais ações">{EXTRA_KEYS.filter(key=>extras.includes(key)).map(key=><button key={key} type="button" onClick={()=>use(key)}><span aria-hidden="true">{GESTURES[key].emoji}</span> {GESTURES[key].label}</button>)}</div>
  <p className="taverna-wheel-help">Segure <kbd>T</kbd>, mova o mouse e solte para agir. No toque, escolha uma ação.</p>
 </div>;
}
