import {useState} from 'react';
import type {OnlinePerson} from './game';
import type {MapDefinition} from '../../taverna/shared/map.ts';
export default function OnlineList({people,maps,me,onVisit}:{people:OnlinePerson[];maps:Record<string,MapDefinition>;me:string;onVisit(id:string):void}){
  const [selected,setSelected]=useState('');
  return <details className="taverna-online" onKeyDown={e=>{if(e.key==='Escape'){e.currentTarget.open=false;setSelected('');}}}>
    <summary>{people.length===1?'Só você na sede':`${people.length} aventureiros na sede`} <span aria-hidden="true">⌄</span></summary>
    <section aria-label="Pessoas online"><header><b>Quem está na Guilda</b><small>Escolha alguém para ir até lá</small></header><ul>{people.map(p=><li key={p.sessionId}>
      <button type="button" aria-expanded={selected===p.sessionId} onClick={()=>setSelected(selected===p.sessionId?'':p.sessionId)}><span><b>{p.name}{p.sessionId===me?' (você)':''}</b><small>{maps[p.map]?.name??p.map}</small></span><i aria-hidden="true">●</i></button>
      {selected===p.sessionId&&p.sessionId!==me&&<button className="online-visit" onClick={e=>{onVisit(p.sessionId);e.currentTarget.closest('details')?.removeAttribute('open');setSelected('');}}>✦ Ir até {p.name}</button>}
    </li>)}</ul></section>
  </details>;
}
