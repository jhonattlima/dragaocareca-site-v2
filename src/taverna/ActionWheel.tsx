import {useEffect} from 'react';
import {GESTURES,WHEEL_KEYS,EXTRA_KEYS,GESTURE_KEYS,type Gesture} from '../../taverna/shared/gestures.ts';

const typing=()=>{const el=document.activeElement as HTMLElement|null;return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));};
// The gestures as a small tray above the toolbar: one tap makes the gesture. T opens and closes it;
// the number keys still make the first eight gestures without opening anything.
export default function ActionWheel({open,onOpenChange,onUse,extras=EXTRA_KEYS}:{open:boolean;onOpenChange(open:boolean):void;onUse(action:Gesture):void;extras?:Gesture[]}){
 useEffect(()=>{
  const down=(event:KeyboardEvent)=>{
   if(event.code==='Escape' && open){onOpenChange(false);return;}
   if(event.code!=='KeyT' || event.repeat || typing() || document.querySelector('.taverna-dialog'))return;
   event.preventDefault();onOpenChange(!open);
  };
  window.addEventListener('keydown',down);
  return()=>window.removeEventListener('keydown',down);
 },[open,onOpenChange]);
 if(!open)return null;
 const use=(action:Gesture)=>{onOpenChange(false);onUse(action);};
 const keys=[...WHEEL_KEYS,...EXTRA_KEYS.filter(key=>extras.includes(key))];
 return <div className="taverna-gestures" role="menu" aria-label="Gestos">
  {keys.map(key=>{const number=GESTURE_KEYS.indexOf(key)+1;return <button key={key} type="button" role="menuitem" title={`${GESTURES[key].label}${number<=8?` (${number})`:''}`} aria-label={GESTURES[key].label}
   onPointerDown={event=>event.preventDefault()} onClick={()=>use(key)}>
   <span aria-hidden="true">{GESTURES[key].emoji}</span><small>{GESTURES[key].label}</small></button>;})}
 </div>;
}
