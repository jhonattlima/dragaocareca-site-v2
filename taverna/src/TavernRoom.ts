import {loadRadioCatalog} from './radio.ts';
import {tickRadio,isRadioStation,type RadioState} from '../shared/radio.ts';
import { latestNotes, noteDay, pinNote } from '../shared/notes.ts';
import { visitLanding } from '../shared/visit.ts';
import { trackPresence } from './presence.ts';
import { isLabCharacter } from '../shared/lab.ts';
import { characterSheet } from '../shared/characters.ts';
import { positions, restorePlace } from './positions.ts';
import { boundary } from '../shared/interaction.ts';
import { teleportLanding, TELEPORT_MS } from '../shared/teleport.ts';
import { randomInt, randomUUID } from 'node:crypto';
import { ErrorCode, Room, ServerError, type Client, type Deferred, type Delayed } from '@colyseus/core';
import { CHAT_HISTORY, cleanText, diceCommand, roll, rollText, type ChatKind, type ChatLine } from '../shared/chat.ts';
import { isGesture, type GestureEvent } from '../shared/gestures.ts';
import { SIGNAL_MAX, type MediaState, type SignalEvent, type SignalMessage } from '../shared/calls.ts';
import { SCREEN_ACTIONS, SKIP_SECONDS, youtubeId, type ScreenAction, type Screening } from '../shared/cinema.ts';
import { NOTE_MAX, TABLE_DICE, cuddleReaction, throwDart, type Note } from '../shared/things.ts';
import { load, save, flush } from './store.ts';
import { FIRST_MAP, MAPS, V2_MAPS } from '../shared/map.ts';
import { compileMaps, isDir, stepDuration, step, STEP_BURST, type Place } from '../shared/movement.ts';
import { ROOM, RECONNECT_SECONDS, REPLACED, type StepMessage } from '../shared/protocol.ts';
import { readTicket, tavernSecret, type Ticket } from '../shared/ticket.ts';
import { TavernState, Traveler } from './state.ts';



// Nonces of tickets already used, until they expire. Process-wide, so a ticket cannot be reused in a
// fresh room either.
const usedNonces = new Map<string, number>();
function claimNonce(ticket: Ticket) {
  const now = Date.now();
  for (const [nonce, exp] of usedNonces) if (exp <= now) usedNonces.delete(nonce);
  if (usedNonces.has(ticket.nonce)) return false;
  usedNonces.set(ticket.nonce, ticket.exp);
  return true;
}

type TavernClient = Client<{ auth: Ticket }>;
type Located = Place & { map: string; seatId?:string };
// Steps refill at the current map's fastest permitted pace, with a small burst for network jitter.
type Pace = { tokens: number; at: number };
// The other messages a member sends refill the same way, each kind at its own pace.
const LIMITS = { chat: { burst: 5, ms: 1200 }, gesture: { burst: 3, ms: 800 }, use: { burst: 2, ms: 1500 }, pin: { burst: 3, ms: 10_000 }, screen: { burst: 4, ms: 2000 }, media: { burst: 6, ms: 500 }, signal: { burst: 80, ms: 25 } } satisfies Record<string, { burst: number; ms: number }>;
type Limited = keyof typeof LIMITS;

export class TavernRoom extends Room<{ state: TavernState; client: TavernClient }> {
  private maps=compileMaps(MAPS);
  private locations!:ReturnType<typeof positions>;
  private get boardKey(){return this.roomName==='tavernav2'?'v2-murais':'murais';}
  maxClients = 60;
  state = new TavernState();
  private seatOrigins=new Map<string,{x:number;y:number}>();
  private trips = new Map<string,number>(); // Cooldown before opening another journey.
  private travelling = new Set<string>(); // Only the light animation locks movement.
  private paces = new Map<string, Pace>();
  private limits = new Map<string, Pace>(); // keyed by kind and session
  private history: ChatLine[] = [];
  private lineId = 0;
  // The notes on each board, by the board's thing id. They survive a restart when TAVERNA_DATA is set.
  private boards = new Map<string, Note[]>();
  private noteDays: Record<string,string> = {};
  private stopPresence?: () => void;
  private radioCatalog=loadRadioCatalog();
  private radio:RadioState={station:'bardo',index:0,offset:0,at:Date.now(),playing:false};
  // What the cinema's screen shows: `offset` seconds into the video at `at` (the server's clock).
  private screening: (Screening & { at: number }) | null = null;
  // Sessions closed because the member opened the Taverna elsewhere: gone at once, no reconnection.
  private replaced = new Set<string>();
  // Sessions that dropped without leaving, held for a reconnection for RECONNECT_SECONDS. A reload drops
  // the page's connection this way and comes back in a new one, which gives up on the old at once.
  private waiting = new Map<string, { reconnection: Deferred<Client>; timeout: Delayed }>();

  onAuth(_client: TavernClient, options: { ticket?: unknown }) {
    const secret = tavernSecret();
    const ticket = secret ? readTicket(options?.ticket, secret) : null;
    if (!ticket || !claimNonce(ticket)) throw new ServerError(ErrorCode.AUTH_FAILED, 'Ingresso inválido ou vencido. Recarregue a página.');
    return ticket;
  }

  onCreate() {
    this.onMessage('scroll-investigate',async(client:TavernClient,message:{object?:unknown}|null)=>{
      if(!this.allow(client.sessionId,'screen'))return;const p=this.state.travelers.get(client.sessionId);if(!p||typeof message?.object!=='string')return;
      const t=this.maps[p.map]?.things?.find(t=>t.id===message.object&&t.kind==='ambiente');if(!t||p.x<t.area.x-1||p.x>t.area.x+t.area.w+1||p.y<t.area.y-1||p.y>t.area.y+t.area.h+1)return;
      const url=process.env.POCKETBASE_URL;if(!url){client.send('scroll-result',{error:'Gincana indisponível: conexão com o arquivo não configurada.'});return;}
      try{const r=await fetch(url+'/api/dc/scroll-discover',{method:'POST',headers:{'Content-Type':'application/json','X-Tavern-Key':tavernSecret()!},body:JSON.stringify({profile:p.memberId,object:t.id}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Arquivo indisponível ('+r.status+')');client.send('scroll-result',await r.json());}catch{client.send('scroll-result',{error:'Não foi possível consultar os pergaminhos. Tente novamente.'});}
    });
    this.maps=compileMaps(this.roomName==='tavernav2'?V2_MAPS:MAPS);
    this.locations=positions(this.roomName);
    this.onMessage('radio',(client:TavernClient,message:{station?:unknown}|null)=>{
      const found=this.thingFor(client,'radio-da-taverna');
      if(!found||found.thing.kind!=='radio'||!isRadioStation(message?.station)||!this.allow(client.sessionId,'screen')){client.send('radio-error',{message:'Aproxime-se do rádio para escolher a estação.'});return;}
      this.radio={station:message.station,index:0,offset:0,at:Date.now(),playing:false};this.radioTick();
    });
    this.clock.setInterval(()=>this.radioTick(),1000);
    this.boards=new Map(Object.entries(load<Record<string,Note[]>>(this.boardKey,{})).map(([id,notes])=>[id,latestNotes(notes)]));
    this.noteDays=load<Record<string,string>>(`${this.boardKey}-dias`,{});
    if(this.roomName===ROOM||this.roomName==='tavernav2') this.stopPresence=trackPresence(this.roomId,()=>[...this.state.travelers].filter(([id])=>this.clients.some(c=>c.sessionId===id)&&!this.waiting.has(id)).map(([,p])=>p));
    this.onMessage('visit',(client:TavernClient,message:{sessionId?:unknown}|null)=>this.visit(client,message?.sessionId));
    this.onMessage('preview-character',(client:TavernClient,message:{sheet?:unknown}|null)=>{
      if(client.auth?.canPreview!==true || (message?.sheet!==null && !isLabCharacter(message?.sheet)))return;
      const traveler=this.state.travelers.get(client.sessionId);if(!traveler)return;
      traveler.previewSheet=message?.sheet??'';
    });
    this.onMessage('teleport', (client: TavernClient, message: {destination?:unknown}|null) => this.teleport(client,message?.destination));
    this.onMessage('seat',(client:TavernClient,message:{id?:unknown}|null)=>this.sit(client,message?.id));
    this.onMessage('step', (client: TavernClient, message: Partial<Record<keyof StepMessage, unknown>>) => this.walk(client, message));
    // Turning in place when a walk ends (mostly downwards ends facing the viewer); never moves.
    this.onMessage('face', (client: TavernClient, message: { dir?: unknown } | null) => {
      const traveler = this.state.travelers.get(client.sessionId);
      if (!traveler || traveler.seatId || this.travelling.has(client.sessionId) || !isDir(message?.dir) || !this.allow(client.sessionId, 'gesture')) return;
      traveler.dir = message.dir;
      this.remember(client.sessionId);
    });
    this.onMessage('chat', (client: TavernClient, message: { text?: unknown } | null) => this.chat(client, message?.text));
    this.onMessage('gesture', (client: TavernClient, message: { gesture?: unknown } | null) => this.gesture(client, message?.gesture));
    this.onMessage('use', (client: TavernClient, message: { thing?: unknown; sides?: unknown } | null) => this.use(client, message));
    this.onMessage('screen', (client: TavernClient, message: { thing?: unknown; action?: unknown; video?: unknown } | null) => this.screen(client, message));
    this.onMessage('media', (client: TavernClient, message: Partial<Record<keyof MediaState, unknown>> | null) => this.media(client, message));
    this.onMessage('signal', (client: TavernClient, message: Partial<Record<keyof SignalMessage, unknown>> | null) => this.relay(client, message));
    this.onMessage('pin', (client: TavernClient, message: { thing?: unknown; text?: unknown } | null) => this.pin(client, message));
    this.onMessage('unpin', (client: TavernClient, message: { thing?: unknown; note?: unknown } | null) => this.unpin(client, message));
    // A browser that has set up its handlers asks for what happened before it arrived.
    this.onMessage('sync', (client: TavernClient) => {
      client.send('history', this.history);
      client.send('boards', Object.fromEntries(this.boards));
      client.send('screening', this.nowShowing());
      client.send('radio-catalog',this.radioCatalog);
      client.send('radio-state',this.radio);
    });
  }

  // Returning accounts restore their last safe point. A live tab takeover keeps the current point;
  onJoin(client: TavernClient) {
    const member = client.auth;
    if (!member) return;
    let place = restorePlace(this.locations.get(member.id),this.maps,[...this.state.travelers.values()].filter(t=>t.memberId!==member.id).map(t=>({...t,dir:isDir(t.dir)?t.dir:'down'}))) ?? this.arrival();
    for (const other of this.clients) {
      if (other === client || other.auth?.id !== member.id) continue;
      this.replaced.add(other.sessionId);
      place = this.takeOver(other.sessionId) ?? place;
      other.leave(REPLACED, 'A Taverna foi aberta em outra janela.');
    }
    for (const sessionId of this.waiting.keys()) {
      if (this.state.travelers.get(sessionId)?.memberId !== member.id) continue;
      place = this.takeOver(sessionId) ?? place;
      this.stopWaiting(sessionId)?.reject();
    }
    place=restorePlace(place,this.maps,[...this.state.travelers.values()].map(t=>({...t,dir:isDir(t.dir)?t.dir:'down'})))??this.arrival();
    this.state.travelers.set(client.sessionId, new Traveler({
      memberId: member.id, name: member.name, species: member.species, className: member.className, emblem: member.emblem, level: member.level,
      ...place, seatId:place.seatId??'', characterSheet:characterSheet(member.characterId), previewSheet:'', seq: 0, run: false, mic: false, cam: false,
    }));
    this.remember(client.sessionId);
    this.paces.set(client.sessionId, { tokens: STEP_BURST, at: Date.now() });
  }

  // Removes the member's old avatar and tells where it stood.
  private takeOver(sessionId: string): Located | null {
    const old = this.state.travelers.get(sessionId);
    this.remember(sessionId);
    this.forget(sessionId);
    return old && isDir(old.dir) && this.maps[old.map] ? { map: old.map, x: old.x, y: old.y, dir: old.dir, seatId:old.seatId } : null;
  }

  private arrival(): Located {
    const { spawns = [] } = this.maps[FIRST_MAP];
    const taken = new Set([...this.state.travelers.values()].filter(traveler => traveler.map === FIRST_MAP).map(traveler => `${traveler.x},${traveler.y}`));
    const spawn = spawns.find(spot => !taken.has(`${spot.x},${spot.y}`)) ?? spawns[Math.floor(Math.random() * spawns.length)];
    return { map: FIRST_MAP, x: spawn.x, y: spawn.y, dir: 'up' };
  }

  // A step is applied with the same rules the browser predicts with; the step number is acknowledged
  // even when the step is refused, so the browser knows to fall back to the server's position.
  private walk(client: TavernClient, message: Partial<Record<keyof StepMessage, unknown>>) {
    const traveler = this.state.travelers.get(client.sessionId), pace = this.paces.get(client.sessionId);
    const map = this.maps[traveler?.map ?? ''], seq = message?.seq;
    if (!traveler || !pace || !map || !isDir(message?.dir) || typeof seq !== 'number' || !Number.isInteger(seq) || seq <= traveler.seq || seq > 0x7fffffff) return;
    if(traveler.seatId){const seat=map.seats.find(s=>s.id===traveler.seatId);traveler.dir=seat?.rotatable?message.dir:seat?.dir??traveler.dir;traveler.run=false;traveler.seq=seq;this.remember(client.sessionId);return;}
    const now = Date.now();
    pace.tokens = Math.min(STEP_BURST, pace.tokens + (now - pace.at) / stepDuration(map,true));
    pace.at = now;
    if (pace.tokens >= 1 && !this.travelling.has(client.sessionId)) {
      pace.tokens -= 1;
      const next = step(map, traveler, message.dir, isDir(message.side) ? message.side : null);
      traveler.map = next.map; traveler.x = next.x; traveler.y = next.y; traveler.dir = next.dir;
      traveler.run = message.run === true;
    }
    traveler.seq = seq;
    this.remember(client.sessionId);
  }

  private sit(client:TavernClient,id:unknown) {
    const t=this.state.travelers.get(client.sessionId);
    if(!t || this.travelling.has(client.sessionId))return;
    if(id===null){
      if(!t.seatId)return;
      const map=this.maps[t.map], candidates=[];
      const origin=this.seatOrigins.get(client.sessionId);if(origin)candidates.push(origin);
      for(let y=t.y-2;y<=t.y+2;y++)for(let x=t.x-2;x<=t.x+2;x++)candidates.push({x,y});
      const exit=candidates.find(p=>map.walkable(p.x,p.y)&&!map.portalAt(p.x,p.y)&&![...this.state.travelers.values()].some(o=>o!==t&&o.map===t.map&&o.x===p.x&&o.y===p.y));
      if(!exit){client.send('seat-error',{message:'Aguarde um espaço livre ao lado do assento.'});return;}
      t.x=exit.x;t.y=exit.y;t.seatId='';this.seatOrigins.delete(client.sessionId);this.remember(client.sessionId);return;
    }
    const seat=this.maps[t.map]?.seats?.find(s=>s.id===id);
    const object=this.maps[t.map]?.furniture?.find(o=>o.id===seat?.objectId);
    const close=seat && (object ? boundary(object,{x:t.x+.5,y:t.y+.7}).distance<=2 : Math.hypot(t.x-seat.x,t.y-seat.y)<=2);
    if(!seat || !close || [...this.state.travelers.values()].some(o=>o!==t&&o.map===t.map&&o.seatId===id)) {
      client.send('seat-error',{message:'Aproxime-se de um assento livre e aperte Espaço.'});return;
    }
    this.seatOrigins.set(client.sessionId,{x:t.x,y:t.y});
    t.x=seat.x;t.y=seat.y;t.dir=seat.dir;t.seatId=seat.id;t.run=false;this.remember(client.sessionId);
  }

  private teleport(client:TavernClient,destination:unknown) {
    const traveler=this.state.travelers.get(client.sessionId), now=Date.now();
    const reject=()=>client.send('teleport-result',{ok:false,message:'Aproxime-se do portal ou escolha outro destino livre.'});
    if(!traveler || (this.trips.get(client.sessionId)??0)>now) return reject();
    const occupied=()=>[...this.state.travelers.values()].filter(t=>t!==traveler);
    if(!teleportLanding(this.maps,traveler,destination,occupied())) return reject();
    this.trips.set(client.sessionId,now+TELEPORT_MS+1200);
    this.travelling.add(client.sessionId);
    traveler.run=false;
    this.broadcast('portal-light',{sessionId:client.sessionId,map:traveler.map,x:traveler.x,y:traveler.y});
    this.clock.setTimeout(()=>{
      // Colyseus' simulation clock and Date.now can differ slightly. Completion, rather than
      // subtracting the cooldown from a wall-clock deadline, releases the movement lock.
      this.travelling.delete(client.sessionId);
      if(this.state.travelers.get(client.sessionId)!==traveler || !this.clients.includes(client)) return;
      const landing=teleportLanding(this.maps,traveler,destination,occupied());
      if(!landing) return reject();
      Object.assign(traveler,landing); traveler.seatId=''; traveler.run=false;this.remember(client.sessionId);
      client.send('teleport-result',{ok:true,...landing});
      this.broadcast('portal-light',{sessionId:client.sessionId,...landing});
    },TELEPORT_MS);
  }

  // The browser names a live session, never a coordinate; the server chooses a safe free point.
  private visit(client:TavernClient,id:unknown) {
    const now=Date.now(), traveler=this.state.travelers.get(client.sessionId);
    const reject=()=>client.send('teleport-result',{ok:false,message:'Essa pessoa saiu ou não há espaço livre ao lado dela.'});
    if(!traveler || typeof id!=='string' || id===client.sessionId || this.waiting.has(id)
      || !this.clients.some(c=>c.sessionId===id) || (this.trips.get(client.sessionId)??0)>now) return reject();
    const target=this.state.travelers.get(id),map=target && this.maps[target.map];
    if(!target || !map)return reject();
    const landing=visitLanding(map,target,[...this.state.travelers.values()].filter(t=>t!==traveler&&t.map===target.map));
    if(!landing)return reject();
    this.trips.set(client.sessionId,now+2000);this.travelling.add(client.sessionId);
    traveler.run=false;
    this.broadcast('portal-light',{sessionId:client.sessionId,map:traveler.map,x:traveler.x,y:traveler.y});
    this.clock.setTimeout(()=>{
      this.travelling.delete(client.sessionId);
      const person=this.state.travelers.get(id),destination=person&&this.maps[person.map];
      const place=person&&destination&&!this.waiting.has(id)&&this.clients.some(c=>c.sessionId===id)
        ?visitLanding(destination,person,[...this.state.travelers.values()].filter(t=>t!==traveler&&t.map===person.map)):null;
      if(!place || this.state.travelers.get(client.sessionId)!==traveler || !this.clients.includes(client))return reject();
      Object.assign(traveler,place);traveler.seatId='';this.seatOrigins.delete(client.sessionId);this.remember(client.sessionId);
      client.send('teleport-result',{ok:true,...place});this.broadcast('portal-light',{sessionId:client.sessionId,...place});
    },TELEPORT_MS);
  }

  // A line said in the chat, or the dice rolled with /rolar.
  private chat(client: TavernClient, value: unknown) {
    const traveler = this.state.travelers.get(client.sessionId), text = cleanText(value);
    if (!traveler || !text || !this.allow(client.sessionId, 'chat')) return;
    const dice = diceCommand(text);
    if (dice) this.say(client.sessionId, traveler, 'dado', rollText(dice, roll(dice, sides => randomInt(1, sides + 1))));
    else this.say(client.sessionId, traveler, 'fala', text);
  }

  private gesture(client: TavernClient, gesture: unknown) {
    const traveler = this.state.travelers.get(client.sessionId);
    if (!traveler || !isGesture(gesture) || !this.allow(client.sessionId, 'gesture')) return;
    this.broadcast('gesture', { sessionId: client.sessionId, map: traveler.map, gesture } satisfies GestureEvent);
  }

  private radioTick(){
    const occupied=[...this.state.travelers].some(([id,t])=>t.map==='taverna'&&!this.waiting.has(id)&&this.clients.some(c=>c.sessionId===id));
    this.radio=tickRadio(this.radio,this.radioCatalog,occupied);this.broadcast('radio-state',this.radio);
  }

  // The thing the traveler stands by, if it is the one the browser names.
  private thingFor(client: TavernClient, id: unknown) {
    const traveler = this.state.travelers.get(client.sessionId);
    const thing = traveler ? this.maps[traveler.map]?.thingAt(traveler.x, traveler.y) : null;
    return traveler && thing && thing.id === id ? { traveler, thing } : null;
  }

  // Space by the dice table rolls a die (a d20 unless another of the table's is asked for); by the
  // dartboard it throws a dart. Either way everyone hears how it went. By the bebeholder's crib it's a
  // cuddle: everyone hears how it took it, and sees it beam when it liked it (the cuddler's browser
  // then asks the Guild for the day's XP).
  private use(client: TavernClient, message: { thing?: unknown; sides?: unknown } | null) {
    const found = this.thingFor(client, message?.thing);
    if (!found || !this.allow(client.sessionId, 'use')) return;
    const { traveler, thing } = found;
    if (thing.kind === 'dados') {
      const dice = { count: 1, sides: TABLE_DICE.includes(message?.sides as number) ? message?.sides as number : 20, bonus: 0 };
      this.say(client.sessionId, traveler, 'dado', rollText(dice, roll(dice, sides => randomInt(1, sides + 1))));
    } else if (thing.kind === 'dardos') {
      this.say(client.sessionId, traveler, 'dardo', throwDart(() => randomInt(0, 1_000_000) / 1_000_000).text);
    } else if (thing.kind === 'bebeholder') {
      const reaction = cuddleReaction(() => randomInt(0, 1_000_000) / 1_000_000);
      this.say(client.sessionId, traveler, 'carinho', `fez carinho no Bebeholder: ${reaction.text}`,thing.id);
      this.broadcast('cuddle', { thing: thing.id, sessionId: client.sessionId, happy: reaction.happy });
    }
  }

  // Standing by the screen: a link puts that video on from the start; the actions pause, play, skip
  // SKIP_SECONDS either way or turn the screen off.
  private screen(client: TavernClient, message: { thing?: unknown; action?: unknown; video?: unknown } | null) {
    const found = this.thingFor(client, message?.thing), video = youtubeId(message?.video), action = message?.action as ScreenAction;
    const shown = this.nowShowing(), now = Date.now();
    if (found?.thing.kind !== 'tela' || !(video || (shown && SCREEN_ACTIONS.includes(action))) || !this.allow(client.sessionId, 'screen')) return;
    if (video) this.screening = { videoId: video, playing: true, offset: 0, at: now };
    else if (action === 'stop') this.screening = null;
    else if (action === 'pause' || action === 'play') this.screening = { ...shown!, playing: action === 'play', at: now };
    else this.screening = { ...shown!, offset: Math.max(0, shown!.offset + (action === 'back' ? -SKIP_SECONDS : SKIP_SECONDS)), at: now };
    this.broadcast('screening', this.nowShowing());
  }

  // Where the film is right now.
  private nowShowing(): Screening | null {
    const show = this.screening;
    if (!show) return null;
    return { videoId: show.videoId, playing: show.playing, offset: show.offset + (show.playing ? (Date.now() - show.at) / 1000 : 0) };
  }

  private media(client: TavernClient, message: Partial<Record<keyof MediaState, unknown>> | null) {
    const traveler = this.state.travelers.get(client.sessionId);
    if (!traveler || !this.allow(client.sessionId, 'media')) return;
    traveler.mic = message?.mic === true;
    traveler.cam = message?.cam === true;
  }

  // A browser's call signal goes on to the other browser, only between members on the same map.
  private relay(client: TavernClient, message: Partial<Record<keyof SignalMessage, unknown>> | null) {
    const from = this.state.travelers.get(client.sessionId), to = this.state.travelers.get(String(message?.to));
    const signal = message?.signal, target = this.clients.find(other => other.sessionId === message?.to);
    if (!from || !to || !target || from.map !== to.map || !signal || typeof signal !== 'object') return;
    if (JSON.stringify(signal).length > SIGNAL_MAX || !this.allow(client.sessionId, 'signal')) return;
    target.send('signal', { from: client.sessionId, signal } as SignalEvent);
  }

  private pin(client: TavernClient, message: { thing?: unknown; text?: unknown } | null) {
    const found = this.thingFor(client, message?.thing), text = cleanText(message?.text, NOTE_MAX);
    if (!client.auth)return;
    if (!found || found.thing.kind!=='mural' || !text){client.send('board-result',{ok:false,board:message?.thing,message:'Aproxime-se do painel no hall para prender seu bilhete.'});return;}
    if(!this.allow(client.sessionId,'pin'))return;
    const { traveler, thing } = found, notes = this.boards.get(thing.id) ?? [];
    const key=`${thing.id}:${client.auth.id}`, at=Date.now();
    const result=pinNote(notes,this.noteDays[key],{id:randomUUID(),memberId:client.auth.id,name:traveler.name,emblem:traveler.emblem,text,at});
    client.send('board-result',{ok:result.ok,board:thing.id,message:result.ok?'Seu recado foi colocado no painel.':result.message});
    if(!result.ok)return;
    this.noteDays[key]=noteDay(at);
    this.boards.set(thing.id,result.notes);
    save(`${this.boardKey}-dias`,()=>this.noteDays);flush(`${this.boardKey}-dias`);
    this.boardsChanged();
  }

  // Only the author takes a note down, from anywhere.
  private unpin(client: TavernClient, message: { thing?: unknown; note?: unknown } | null) {
    const notes = this.boards.get(String(message?.thing)) ?? [];
    const index = notes.findIndex(note => note.id === message?.note && note.memberId === client.auth?.id);
    if (index < 0) return;
    notes.splice(index, 1);
    this.boardsChanged();
  }

  private boardsChanged() {
    const boards = Object.fromEntries(this.boards);
    this.broadcast('boards', boards);
    save(this.boardKey, () => boards);flush(this.boardKey);
  }

  private say(sessionId: string, traveler: Traveler, kind: ChatKind, text: string, thingId?:string) {
    const line: ChatLine = { id: ++this.lineId, sessionId, name: traveler.name, emblem: traveler.emblem, map: traveler.map, kind, text, at: Date.now(), ...(thingId?{thingId}:{}) };
    this.history.push(line);
    if (this.history.length > CHAT_HISTORY) this.history.shift();
    this.broadcast('chat', line);
  }

  private allow(sessionId: string, kind: Limited) {
    const { burst, ms } = LIMITS[kind], key = `${kind}:${sessionId}`, now = Date.now();
    const pace = this.limits.get(key) ?? { tokens: burst, at: now };
    pace.tokens = Math.min(burst, pace.tokens + (now - pace.at) / ms);
    pace.at = now;
    this.limits.set(key, pace);
    if (pace.tokens < 1) return false;
    pace.tokens -= 1;
    return true;
  }

  // The room's clock times the wait, so a wait given up early leaves no timer running.
  onDrop(client: TavernClient) {
    const { sessionId } = client;
    this.remember(sessionId);this.locations.flush();
    if (this.replaced.has(sessionId)) return;
    const reconnection = this.allowReconnection(client, 'manual');
    this.waiting.set(sessionId, { reconnection, timeout: this.clock.setTimeout(() => this.stopWaiting(sessionId)?.reject(), RECONNECT_SECONDS * 1000) });
  }

  onReconnect(client: TavernClient) {
    this.stopWaiting(client.sessionId);
  }

  onLeave(client: TavernClient) {
    this.remember(client.sessionId);this.locations.flush();
    this.replaced.delete(client.sessionId);
    this.stopWaiting(client.sessionId);
    this.forget(client.sessionId);
  }

  private stopWaiting(sessionId: string) {
    const wait = this.waiting.get(sessionId);
    wait?.timeout.clear();
    this.waiting.delete(sessionId);
    return wait?.reconnection;
  }

  onDispose(){this.stopPresence?.();flush(this.boardKey);flush(`${this.boardKey}-dias`);for(const id of this.state.travelers.keys())this.remember(id);this.locations.flush();}

  private remember(sessionId:string){
    const t=this.state.travelers.get(sessionId);if(!t||!isDir(t.dir))return;
    this.locations.set(t.memberId,{map:t.map,x:t.x,y:t.y,dir:t.dir,...(t.seatId?{seatId:t.seatId}:{})});
  }

  private forget(sessionId: string) {
    this.state.travelers.delete(sessionId);
    this.paces.delete(sessionId);
    this.trips.delete(sessionId);
    this.travelling.delete(sessionId);
    this.seatOrigins.delete(sessionId);
    for (const kind of Object.keys(LIMITS)) this.limits.delete(`${kind}:${sessionId}`);
  }
}
