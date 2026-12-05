import ScrollEvents from './ScrollEvents';
import {extraActionsFor} from '../../taverna/shared/actions-r18.ts';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Room } from '@colyseus/sdk';
import { REPLACED, ROOM } from '../../taverna/shared/protocol.ts';
import type { ChatLine } from '../../taverna/shared/chat.ts';
import {LAB_CHARACTERS} from '../../taverna/shared/lab.ts';
import {RadioDialog,RadioPlayer,type HeardRadio} from './Radio';
import {emptyRadioCatalog,type RadioCatalog} from '../../taverna/shared/radio.ts';
import OnlineList from './OnlineList';
import type {OnlinePerson} from './game';
import ActionWheel from './ActionWheel';
import Joystick from './Joystick';
import { MAPS, V2_MAPS, type Thing } from '../../taverna/shared/map.ts';
import type { Screening } from '../../taverna/shared/cinema.ts';
import { TABLE_DICE, THING_ACTIONS, type Boards } from '../../taverna/shared/things.ts';
import BoardDialog from './BoardDialog';
import { CinemaDialog, CinemaPicture, type Heard } from './Cinema';
import CallStrip from './CallStrip';
import type { Calls } from './calls';
import Chat from './Chat';
import type { Nearby, Tavern } from './game';

type Status =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string; login?: boolean }
  | { kind: 'left'; message: string };

// guildBase: where the Guild's pages live (a mission's page opens from there in a panel).
type Props = { tints: Record<string, string>; loginHref: string; guildBase?: string; v2?:boolean };

// Lines the page keeps on screen.
const KEEP_LINES = 100;
const typing = () => { const el = document.activeElement as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName)); };


// Visuals come from the signed account assignment; URL parameters cannot change them.

// Opens the Taverna: asks the site for an entry ticket, joins the room and starts the map. Phaser and
// the Colyseus client load only here, so the rest of the Guild doesn't carry them.
export default function TavernaApp({ tints, loginHref, guildBase = '', v2=false }: Props) {
  const maps=v2 ? V2_MAPS : MAPS;
  const [scrollFinds,setScrollFinds]=useState<any[]>([]);
  const [eventRefresh,setEventRefresh]=useState(0);
  const [canPreview,setCanPreview]=useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'loading' });
  const [area, setArea] = useState('');
  const [, setCount] = useState(0);
  const [people,setPeople]=useState<OnlinePerson[]>([]);
  const [dropped, setDropped] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [here, setHere] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [gesturesOpen, setGesturesOpen] = useState(false);
  const [characterOpen,setCharacterOpen]=useState(false);
  const [previewSheet,setPreviewSheet]=useState('galdrim-r18');
  const [near, setNear] = useState<Thing | null>(null);
  const nearRef=useRef<Thing|null>(null);nearRef.current=near;
  const [radioCatalog,setRadioCatalog]=useState<RadioCatalog>(emptyRadioCatalog);
  const [radio,setRadio]=useState<HeardRadio|null>(null);
  const [boards, setBoards] = useState<Boards>({});
  const [panel, setPanel] = useState<Thing | null>(null); // the board or the screen controls open on the page
  const [show, setShow] = useState<Heard | null>(null); // what the cinema's screen shows
  const screenBox = useRef<HTMLDivElement>(null);
  const screenBackdrop=useRef<HTMLDivElement>(null);
  const screenHit=useRef<HTMLButtonElement>(null);
  const screenClose=useRef<HTMLButtonElement>(null);
  const [bigScreen, setBigScreen] = useState(false); // the picture blown up in the middle of the page
  const [nearby, setNearby] = useState<Nearby[]>([]);
  const [media, setMedia] = useState({ mic: false, cam: false });
  const [, setCallsChanged] = useState(0);
  const [notice, setNotice] = useState('');
  const calls = useRef<Calls | null>(null);
  const tavern = useRef<Tavern | null>(null);
  const roomRef = useRef<Room | null>(null);
  const chatInput = useRef<HTMLInputElement>(null);
  const gesturesOpenRef=useRef(gesturesOpen);gesturesOpenRef.current=gesturesOpen;
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  useEffect(() => {
    let cancelled = false;
    let room: Room | null = null;
    let game: Tavern | null = null;
    let phone: Calls | null = null;
    let restarting = false;
    setStatus({ kind: 'loading' });
    (async () => {
      try {
        const response = await fetch(`/api/taverna/ticket${v2?'?v=2':''}`, { cache: 'no-store' });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok) return setStatus({ kind: 'error', message: body.error ?? 'Não deu para abrir a Taverna agora.', login: response.status === 401 });
        setCanPreview(body.canPreview===true && new URLSearchParams(location.search).get('personagens')==='1');
        const [{ Client }, { startTavern }, { Calls }] = await Promise.all([import('@colyseus/sdk'), import('./game'), import('./calls'), document.fonts?.load('700 11px Cinzel').catch(() => null)]);
        if (cancelled) return;
        room = await new Client(body.server).joinOrCreate(v2?'tavernav2':ROOM, { ticket: body.ticket });
        if (cancelled || !stage.current) { void room.leave(); return; }
        roomRef.current = room;
        setLines([]);
        room.onMessage('history', (history: ChatLine[]) => setLines(history.slice(-KEEP_LINES)));
        room.onMessage('chat', (line: ChatLine) => {
          setLines(list => [...list, line].slice(-KEEP_LINES));
          if (!chatOpenRef.current && line.sessionId !== room?.sessionId) setUnread(count => count + 1);
        });
        room.onMessage('teleport-result',(event:{ok:boolean;message?:string})=>{if(!event.ok)setNotice(event.message??'Não foi possível viajar.');});
        room.onMessage('board-result',(e:{message:string})=>setNotice(e.message));
        room.onMessage('seat-error',(e:{message:string})=>setNotice(e.message));
        room.onMessage('server-restarting',()=>{
          restarting=true;
          setNotice('A Taverna está reiniciando. Você poderá entrar novamente em instantes.');
        });
        // The day's first cuddle for the bebeholder is worth 1 XP; the Guild keeps count of the days.
        room.onMessage('cuddle',(e:{sessionId?:string})=>{
          if(e?.sessionId!==room?.sessionId)return;
          void fetch('/api/taverna/bebeholder',{method:'POST',cache:'no-store'}).then(r=>r.json()).then((r:{xp?:number})=>{
            if(!cancelled&&r?.xp)setNotice(`+${r.xp} XP pelo primeiro carinho do dia no Bebeholder.`);
          }).catch(()=>{});
        });
        room.onMessage('scroll-result',(data:any)=>{if(data.error)setNotice(data.error);else if(data.finds?.length){setScrollFinds(data.finds);setEventRefresh(v=>v+1);}});
        room.onMessage('radio-catalog',(catalog:RadioCatalog)=>setRadioCatalog(catalog));
        room.onMessage('radio-state',(state:Omit<HeardRadio,'heard'>)=>setRadio({...state,heard:Date.now()}));
        room.onMessage('radio-error',(e:{message:string})=>setNotice(e.message));
        room.onMessage('boards', (value: Boards) => setBoards(value));
        room.onMessage('screening', (value: Screening | null) => {
          setShow(value && { ...value, heard: Date.now() });
          tavern.current?.setScreening(value);
        });
        room.send('sync');
        phone = calls.current = new Calls(room, Array.isArray(body.ice) ? body.ice : [], () => setCallsChanged(value => value + 1));
        // Eight tries back off over about 21 s, just past the RECONNECT_SECONDS the room keeps the avatar.
        room.reconnection.maxRetries = 8;
        room.onDrop(() => setDropped(true));
        room.onReconnect(() => setDropped(false));
        room.onLeave(code => {
          if (cancelled) return;
          phone?.destroy();
          phone = calls.current = null;
          setMedia({ mic: false, cam: false });
          game?.destroy();
          game = tavern.current = null;
          setDropped(false);
          setStatus({ kind: 'left', message: code === REPLACED ? 'A Taverna foi aberta em outra janela.' : restarting ? 'A Taverna está reiniciando. Tente entrar novamente em instantes.' : 'A conexão com a Taverna caiu.' });
        });
        game = tavern.current = startTavern(stage.current, room, { v2, tints, onArea: setArea, onCount: setCount, onRoster:setPeople, onMap: id => {setHere(id);setPanel(null);},
          onThing: setNear,
          onUse: thing => use(thing),
          onNearby: setNearby, onHint:setNotice,onPreview:setPreviewSheet,
          onScreen: box => {
            for(const el of [screenBox.current,screenBackdrop.current,screenHit.current]) {
              if(!el)continue;
              el.style.display=box?'':'none';
              if(box)Object.assign(el.style,{left:`${box.left}px`,top:`${box.top}px`,width:`${box.width}px`,height:`${box.height}px`});
            }
          },
        });
        setRunning(false);
        setStatus({ kind: 'ready' });
      } catch {
        if (!cancelled) setStatus({ kind: 'error', message: 'Não deu para entrar na Taverna agora. Tente de novo em instantes.' });
      }
    })();
    return () => {
      cancelled = true;
      phone?.destroy();
      calls.current = null;
      game?.destroy();
      tavern.current = roomRef.current = null;
      if (room?.connection.isOpen) void room.leave();
    };
  }, [attempt, tints]);

  useEffect(()=>{tavern.current?.setActionsOpen(characterOpen||!!panel||bigScreen||scrollFinds.length>0);},[characterOpen,panel,bigScreen,scrollFinds.length]);

  // Calls follow the members within reach.
  useEffect(() => { calls.current?.reach(new Map(nearby.map(person => [person.sessionId, person.distance]))); }, [nearby]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 7000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Enter on the map opens the conversation.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || document.querySelector('.taverna-dialog') || typing() || gesturesOpenRef.current || !tavern.current) return;
      event.preventDefault();
      if(nearRef.current?.kind==='ambiente'){use(nearRef.current);return;}
      setChatOpen(true);
      setUnread(0);
      requestAnimationFrame(() => chatInput.current?.focus());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const retry = () => setAttempt(value => value + 1);
  const showing = !!show && !!maps[here]?.things?.some(thing => thing.picture);
  useEffect(() => { if (!showing) setBigScreen(false); }, [showing]);
  useEffect(()=>{
    if(!bigScreen)return;
    const focus=requestAnimationFrame(()=>screenClose.current?.focus());
    const close=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();setBigScreen(false);}};
    window.addEventListener('keydown',close,true);
    return()=>{cancelAnimationFrame(focus);window.removeEventListener('keydown',close,true);};
  },[bigScreen]);
  const toggleRun = () => setRunning(on => { tavern.current?.setRunning(!on); return !on; });
  const toggleChat = () => { setChatOpen(open => !open); setUnread(0); };
  // The microphone and the camera start off; turning one on asks the browser for it.
  const toggleMedia = async (kind: 'mic' | 'cam') => {
    const phone = calls.current, on = !media[kind];
    if (!phone) return;
    try {
      await phone.setMedia(kind === 'mic' ? 'audio' : 'video', on);
    } catch {
      setNotice(kind === 'mic' ? 'Não deu para ligar o microfone. Confira a permissão do navegador.' : 'Não deu para ligar a câmera. Confira a permissão do navegador.');
      return;
    }
    const next = { ...media, [kind]: on };
    setMedia(next);
    roomRef.current?.send('media', next);
  };
  const send = (text: string) => roomRef.current?.send('chat', { text });
  // Space (or a click on the offer) next to a thing: a board opens, the dice roll, the dart flies, a
  // statue's plaque is read (only on this screen), a mission's page opens over the map, the bebeholder
  // gets a cuddle (everyone in the room sees it).
  const use = (thing: Thing, sides?: number) => {
    tavern.current?.clearSelection();
    if(thing.kind==='ambiente'){roomRef.current?.send('scroll-investigate',{object:thing.id});tavern.current?.curiosity(thing);return;}
    if(thing.kind==='assento'){roomRef.current?.send('seat',{id:thing.id});return;}
    if(thing.kind==='estatua'){tavern.current?.plaque(thing);return;}
    if (thing.kind === 'radio' || thing.kind === 'mural' || thing.kind === 'tela' || thing.kind === 'teleporte' || thing.kind === 'missao') {tavern.current?.setActionsOpen(true);setPanel(thing);}
    else roomRef.current?.send('use', { thing: thing.id, sides });
  };
  const memberId = () => (roomRef.current?.state as { travelers?: Map<string, { memberId: string }> } | undefined)?.travelers?.get(roomRef.current!.sessionId)?.memberId ?? '';
  // Toolbar buttons don't keep the focus after a click, so the keys go back to the map at once.
  const keepFocus = (event: ReactPointerEvent) => event.preventDefault();
  return (
    <div className="taverna">
      <div className="taverna-stage" ref={stage} onPointerDown={() => setGesturesOpen(false)} />
      {/* The cinema's picture plays only while its room is on screen. Blown up, it is the same player
          (only its box changes), so the film doesn't start over. */}
      <div className="taverna-screen-backdrop" ref={screenBackdrop} style={{display:'none'}} aria-hidden="true" />
      <button ref={screenHit} style={{display:'none'}} type="button"
        className={`taverna-screen-hit${showing && !bigScreen?' is-active':''}`}
        aria-label="Ampliar filme e acessar os controles" title="Ampliar filme e acessar os controles"
        onClick={()=>setBigScreen(true)} />
      <div className={bigScreen ? 'taverna-screen is-big' : 'taverna-screen'} ref={screenBox} style={{ display: 'none' }}>
        {showing && <CinemaPicture show={show!} />}
      </div>
      {bigScreen && showing && <button ref={screenClose} type="button" className="taverna-screen-close"
        onClick={()=>setBigScreen(false)} aria-label="Fechar tela ampliada e voltar ao cinema" title="Fechar tela ampliada (Esc)">
        <span aria-hidden="true">×</span> Voltar ao cinema
      </button>}
      {status.kind === 'ready' && (
        <>
          <div className="taverna-hud" aria-live="polite">
            <strong>{area || 'Sede da Guilda'}</strong>
            <OnlineList people={people} maps={maps} me={roomRef.current?.sessionId??''} onVisit={sessionId=>{roomRef.current?.send('visit',{sessionId});setPanel(null);}}/>
          </div>
          {calls.current && <CallStrip me={{ ...media, stream: calls.current.local }} nearby={nearby} streams={calls.current.streams()} tints={tints} />}
          <ScrollEvents base={guildBase} finds={scrollFinds} onRefresh={eventRefresh} onClose={()=>setScrollFinds([])} onSave={async id=>{try{const r=await fetch('/api/management/save-find',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});if(!r.ok)throw Error();setScrollFinds(fs=>fs.map(f=>f.id===id?{...f,saved:true}:f));}catch{setNotice('Não foi possível guardar agora. Sua descoberta já está registrada.');}}}/>
          {notice && <p className="taverna-banner" role="alert">{notice}</p>}
          {chatOpen && <Chat lines={lines} here={here} tints={tints} input={chatInput} onSend={send} onClose={() => setChatOpen(false)} />}
          {near?.kind==='ambiente'&&!panel&&<div className="taverna-curiosity"><button type="button" onPointerDown={keepFocus} onClick={()=>use(near)} aria-label={`Investigar ${near.name}`}><strong>{near.name}</strong><span><kbd className="for-keys">Espaço / Enter</kbd> Investigar</span></button></div>}
          {near && near.kind!=='ambiente' && !panel && (
            <div className="taverna-use" role="group" aria-label={near.name}>
              <button type="button" onPointerDown={keepFocus} onClick={() => use(near)}>
                <kbd className="for-keys">Espaço</kbd> {near.kind === 'dados' ? 'Rolar 1d20' : near.action ?? THING_ACTIONS[near.kind]}
              </button>
              {near.kind === 'dados' && TABLE_DICE.filter(sides => sides !== 20).map(sides => (
                <button key={sides} type="button" onPointerDown={keepFocus} onClick={() => use(near, sides)}>d{sides}</button>
              ))}
            </div>
          )}
          <RadioPlayer catalog={radioCatalog} state={radio} active={here==='taverna'} onOpen={()=>{const thing=maps.taverna.things?.find(t=>t.kind==='radio');if(thing)setPanel(thing);}}/>
          {panel?.kind==='radio'&&<RadioDialog catalog={radioCatalog} state={radio} onSelect={station=>roomRef.current?.send('radio',{station})} onClose={()=>setPanel(null)}/>}
          {(panel?.kind === 'teleporte') && (
            <div className="taverna-dialog" role="dialog" aria-modal="true" aria-label="Escolha o destino do portal" onKeyDown={e=>{if(e.key==='Escape'){setPanel(null);setNear(null);}}}>
              <section className="taverna-board"><header><h2>Para onde vamos?</h2><button className="taverna-close" autoFocus aria-label="Fechar" onClick={()=>{setPanel(null);setNear(null);}}>×</button></header>
                <p>Escolha um portal. A luz arcana levará você ao outro cômodo.</p>
                <div className="taverna-destinations">{Object.values(maps).filter(m=>m.teleport && m.id!==here).map(m=><button key={m.id} onClick={()=>{tavern.current?.teleport(m.id);setPanel(null);setNear(null);}}><span aria-hidden="true">✦</span> {m.name}</button>)}</div>
              </section>
            </div>
          )}
          {/* A mission is the site's own page (XP and records as there), framed without the Salão's bars. */}
          {panel?.kind === 'missao' && panel.quest && (
            <div className="taverna-dialog" role="dialog" aria-modal="true" aria-label={panel.name} onKeyDown={e=>{if(e.key==='Escape')setPanel(null);}}>
              <section className="taverna-board taverna-mission"><header><h2>{panel.name}</h2><button className="taverna-close" autoFocus aria-label="Fechar" onClick={()=>setPanel(null)}>×</button></header>
                <iframe src={`${guildBase}${panel.quest}`} title={panel.name} />
              </section>
            </div>
          )}
          {panel?.kind === 'mural'  && (
            <BoardDialog board={panel} notes={boards[panel.id] ?? []} me={memberId()} tints={tints}
              onPin={text => roomRef.current?.send('pin', { thing: panel.id, text })}
              onUnpin={note => roomRef.current?.send('unpin', { thing: panel.id, note })}
              onClose={() => setPanel(null)} />
          )}
          {panel?.kind === 'tela' && (
            <CinemaDialog screen={panel} show={show}
              onLink={video => roomRef.current?.send('screen', { thing: panel.id, video })}
              onAction={action => roomRef.current?.send('screen', { thing: panel.id, action })}
              onClose={() => setPanel(null)} />
          )}
          <ActionWheel extras={extraActionsFor(previewSheet)} open={gesturesOpen} onOpenChange={setGesturesOpen} onUse={action=>tavern.current?.gesture(action)} />
          {canPreview && characterOpen && <div className="taverna-dialog" role="dialog" aria-modal="true" aria-labelledby="lab-character-title" onKeyDown={e=>{if(e.key==='Escape')setCharacterOpen(false);}}>
            <section className="taverna-board taverna-lab"><header><h2 id="lab-character-title">Trocar personagem</h2><button className="taverna-close" autoFocus onClick={()=>setCharacterOpen(false)} aria-label="Fechar">×</button></header>
              <p>Teste exclusivo dos administradores autorizados. Sua conta, ficha e personagem vinculado continuam iguais; ao entrar novamente, volta o seu personagem.</p>
              <button className="btn btn-ghost" onClick={()=>{roomRef.current?.send('preview-character',{sheet:null});setCharacterOpen(false);}}>Voltar ao meu personagem</button>
              <div className="taverna-lab-characters">{LAB_CHARACTERS.map(character=><button key={character.id} className={previewSheet===character.id?'is-selected':''} aria-pressed={previewSheet===character.id}
                onClick={()=>{tavern.current?.previewCharacter(character.id);setCharacterOpen(false);}}><b>{character.name}</b><span>{character.detail}</span></button>)}</div>
              <small>Artes originais preservadas. Perfis esquerdos espelhados provisoriamente.</small>
            </section>
          </div>}
          <Joystick onStick={(move, run) => tavern.current?.setStick(move, run)} />
          {/* Compact icons: the label is the tooltip and what screen readers say. */}
          <div className="taverna-bar" role="toolbar" aria-label="Ações na Taverna">
            <button type="button" onPointerDown={keepFocus} className={chatOpen ? 'is-on' : ''} aria-pressed={chatOpen} onClick={toggleChat} title="Conversa (Enter)" aria-label="Conversa">
              <span aria-hidden="true">💬</span>{unread > 0 && <em className="taverna-badge">{unread}</em>}
            </button>
            <button type="button" onPointerDown={keepFocus} className={gesturesOpen ? 'is-on' : ''} aria-expanded={gesturesOpen} onClick={() => setGesturesOpen(open => !open)} title="Gestos (T, ou as teclas 1 a 8)" aria-label="Gestos">
              <span aria-hidden="true">👋</span>
            </button>
            <button type="button" onPointerDown={keepFocus} className={running ? 'is-on' : ''} aria-pressed={running} onClick={toggleRun} title="Correr (ou segure Shift)" aria-label="Correr">
              <span aria-hidden="true">🏃</span>
            </button>
            {canPreview && <button type="button" onPointerDown={keepFocus} onClick={()=>{setGesturesOpen(false);setCharacterOpen(true);}} title="Testar personagens · acesso exclusivo" aria-label="Trocar personagem"><span aria-hidden="true">🧙</span></button>}
            {showing && (
              <button type="button" onPointerDown={keepFocus} className={bigScreen ? 'is-on' : ''} aria-pressed={bigScreen} onClick={() => setBigScreen(on => !on)} title="Ver o filme grande, só na sua tela" aria-label="Tela grande">
                <span aria-hidden="true">📺</span>
              </button>
            )}
          </div>
          <div className="taverna-media" role="group" aria-label="Microfone e câmera">
            <button type="button" onPointerDown={keepFocus} className={media.mic ? 'is-on' : ''} aria-pressed={media.mic} onClick={() => void toggleMedia('mic')} title={media.mic ? 'Microfone ligado: quem estiver perto ouve você' : 'Ligar o microfone'} aria-label="Microfone">
              <span aria-hidden="true">{media.mic ? '🎙' : '🔇'}</span>
            </button>
            <button type="button" onPointerDown={keepFocus} className={media.cam ? 'is-on' : ''} aria-pressed={media.cam} onClick={() => void toggleMedia('cam')} title={media.cam ? 'Câmera ligada: quem estiver perto vê você' : 'Ligar a câmera'} aria-label="Câmera">
              <span aria-hidden="true">📷</span>
            </button>
          </div>
        </>
      )}
      {dropped && <p className="taverna-banner" role="status">Conexão instável. Reconectando…</p>}
      {status.kind !== 'ready' && (
        <div className="taverna-veil" role={status.kind === 'loading' ? 'status' : 'alert'}>
          {status.kind === 'loading' && <p>Abrindo os portões da sede…</p>}
          {status.kind === 'error' && (
            <>
              <p>{status.message}</p>
              {status.login ? <a className="ga-btn is-red" href={loginHref}>Entrar de novo</a> : <button type="button" className="ga-btn is-red" onClick={retry}>Tentar de novo</button>}
            </>
          )}
          {status.kind === 'left' && (
            <>
              <p>{status.message}</p>
              <button type="button" className="ga-btn is-red" onClick={retry}>Voltar para a Taverna</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
