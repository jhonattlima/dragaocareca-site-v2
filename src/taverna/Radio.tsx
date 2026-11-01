import {useEffect,useRef,useState} from 'react';
import {RADIO_STATIONS,type RadioCatalog,type RadioState} from '../../taverna/shared/radio.ts';
export type HeardRadio=RadioState&{heard:number};
export function RadioDialog({catalog,state,onSelect,onClose}:{catalog:RadioCatalog;state:HeardRadio|null;onSelect(id:string):void;onClose():void}){
 const selected=Math.max(0,RADIO_STATIONS.findIndex(s=>s.id===state?.station));
 return <div className="taverna-dialog" role="dialog" aria-modal="true" aria-labelledby="radio-title" onKeyDown={e=>{if(e.key==='Escape')onClose();}}>
  <section className="taverna-radio-dialog">
   <h2 id="radio-title" className="radio-sr-only">Rádio da taverna</h2>
   <button autoFocus className="taverna-close radio-close" onClick={onClose} aria-label="Fechar rádio">×</button>
   <div className="radio-cabinet">
    <img src="/taverna/radio/radio-interface-v1.webp" alt="" draggable={false}/>
    <div className="radio-tuning" aria-hidden="true"><div className="radio-ticks"/><i style={{left:(16+selected*34)+'%'}}/><b>{selected+1}</b><small>{catalog[RADIO_STATIONS[selected].id].length?'FM':'SEM SINAL'}</small></div>
    <div className="radio-presets">{RADIO_STATIONS.map((s,i)=><button key={s.id} aria-label={'Estação '+(i+1)+': '+s.name} aria-pressed={selected===i} onClick={()=>onSelect(s.id)}>{i+1}</button>)}</div>
    <button className="radio-knob" aria-label="Sintonizar próxima estação" title="Sintonizar" onClick={()=>onSelect(RADIO_STATIONS[(selected+1)%3].id)} onKeyDown={e=>{if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){e.preventDefault();onSelect(RADIO_STATIONS[(selected+(['ArrowLeft','ArrowDown'].includes(e.key)?2:1))%3].id);}}}><span style={{transform:'rotate('+(-65+selected*65)+'deg)'}}/></button>
   </div>
  </section>
 </div>;
}

export function RadioPlayer({catalog,state,active,onOpen}:{catalog:RadioCatalog;state:HeardRadio|null;active:boolean;onOpen():void}){
 const audio=useRef<HTMLAudioElement>(null),[volume,setVolume]=useState(.35),[muted,setMuted]=useState(false),[blocked,setBlocked]=useState(false);
 const track=state?catalog[state.station][state.index]:undefined;
 const expected=()=>state?state.offset+(state.playing?Math.max(0,Date.now()-state.heard)/1000:0):0;
 const play=()=>{const el=audio.current;if(!el||!active||!state?.playing||!track)return;
  if(el.readyState&&Math.abs(el.currentTime-expected())>1.5)el.currentTime=Math.min(expected(),Number.isFinite(el.duration)?Math.max(0,el.duration-.1):expected());
  void el.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true));
 };
 useEffect(()=>{if(audio.current){audio.current.volume=volume;audio.current.muted=muted;}},[volume,muted,track?.src]);
 useEffect(()=>{if(!active||!state?.playing)audio.current?.pause();else play();},[active,state,track?.src]);
 useEffect(()=>{const el=audio.current;return()=>{el?.pause();};},[active,track?.src]);
 if(!active)return null;
 return <div className="taverna-radio-player"><audio ref={audio} src={track?.src} preload="metadata" onLoadedMetadata={play} onError={()=>setBlocked(true)}/><button className="radio-now" onClick={onOpen} title="Escolher estação"><b>📻 {Math.max(0,RADIO_STATIONS.findIndex(s=>s.id===state?.station))+1}</b>{track&&<small>{track.title}</small>}</button>{track&&<><button onClick={()=>{setMuted(!muted);if(muted)play();}} aria-label={muted?'Ativar som do rádio':'Silenciar rádio'}>{muted?'🔇':'🔊'}</button><label>Volume<input aria-label="Volume do rádio neste aparelho" type="range" min="0" max="1" step="0.05" value={volume} onChange={e=>setVolume(Number(e.target.value))}/></label>{blocked&&<button onClick={play}>Ouvir</button>}</>}</div>;
}
