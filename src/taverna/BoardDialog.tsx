import { useEffect, useRef, useState } from 'react';
import { cleanText } from '../../taverna/shared/chat.ts';
import { noteDay } from '../../taverna/shared/notes.ts';
import type { Thing } from '../../taverna/shared/map.ts';
import { NOTE_MAX, type Note } from '../../taverna/shared/things.ts';
type Props={board:Thing;notes:Note[];me:string;tints:Record<string,string>;onPin(text:string):void;onUnpin(id:string):void;onClose():void};
const when=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'America/Sao_Paulo'});
export default function BoardDialog({board,notes,me,onPin,onUnpin,onClose}:Props){
  const [draft,setDraft]=useState('');const close=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDivElement>(null);
  const own=notes.find(n=>n.memberId===me), today=!!own&&noteDay(own.at)===noteDay();
  useEffect(()=>{const previous=document.activeElement as HTMLElement|null;close.current?.focus({preventScroll:true});return()=>previous?.focus({preventScroll:true});},[]);
  useEffect(()=>{if(own&&noteDay(own.at)===noteDay())setDraft('');},[own?.at]);
  return <div ref={dialog} className="taverna-dialog" onPointerDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="taverna-board-title" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();onClose();}if(e.key==='Tab'){const controls=dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),textarea:not(:disabled)');if(!controls?.length)return;const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}}>
    <section className="taverna-board taverna-cork"><header><div><small>O que anda acontecendo por aqui?</small><h2 id="taverna-board-title">{board.name}</h2></div><button ref={close} className="taverna-close" onClick={onClose} aria-label="Fechar painel">×</button></header>
      <p className="cork-rule">Um recado por pessoa, por dia · Até 200 caracteres. Seu bilhete fica aqui até você colocar outro.</p>
      <ul className="cork-notes">{[...notes].reverse().map(n=><li key={n.id}><span className="cork-pin" aria-hidden="true"/><p>{n.text}</p><footer><b>{n.name}</b><time dateTime={new Date(n.at).toISOString()}>{when.format(n.at)}</time>{n.memberId===me&&<button onClick={()=>onUnpin(n.id)} aria-label="Retirar meu recado">Retirar</button>}</footer></li>)}{!notes.length&&<li className="cork-empty"><p>O painel está esperando a primeira notícia da Guilda.</p></li>}</ul>
      <form onSubmit={e=>{e.preventDefault();const value=cleanText(draft,NOTE_MAX);if(value&&!today)onPin(value);}}>
        <label htmlFor="cork-draft">{today?'Seu recado de hoje já está no painel. Amanhã você pode trocar.':'Deixe sua notícia, convite ou plano mirabolante'}</label>
        <textarea id="cork-draft" value={draft} disabled={today} rows={2} placeholder="Alguém anima uma missão depois do jantar?" onChange={e=>setDraft([...e.target.value].slice(0,NOTE_MAX).join(''))}/>
        <div className="cork-compose"><small aria-live="polite">{[...draft].length}/{NOTE_MAX} · Horário de Brasília</small><button type="submit" className="ga-btn is-red" disabled={today||!draft.trim()}>Prender bilhete</button></div>
      </form>
    </section>
  </div>;
}
