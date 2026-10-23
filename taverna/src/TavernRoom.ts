import { randomInt, randomUUID } from 'node:crypto';
import { ErrorCode, Room, ServerError, type Client, type Deferred, type Delayed } from '@colyseus/core';
import { CHAT_HISTORY, cleanText, diceCommand, roll, rollText, type ChatKind, type ChatLine } from '../shared/chat.ts';
import { isGesture, type GestureEvent } from '../shared/gestures.ts';
import { SIGNAL_MAX, type MediaState, type SignalEvent, type SignalMessage } from '../shared/calls.ts';
import { SCREEN_ACTIONS, SKIP_SECONDS, youtubeId, type ScreenAction, type Screening } from '../shared/cinema.ts';
import { NOTE_MAX, NOTES_KEPT, TABLE_DICE, throwDart, type Note } from '../shared/things.ts';
import { load, save } from './store.ts';
import { FIRST_MAP, MAPS } from '../shared/map.ts';
import { compileMaps, isDir, RUN_MS, step, STEP_BURST, type Place } from '../shared/movement.ts';
import { RECONNECT_SECONDS, REPLACED, type StepMessage } from '../shared/protocol.ts';
import { readTicket, tavernSecret, type Ticket } from '../shared/ticket.ts';
import { TavernState, Traveler } from './state.ts';

const maps = compileMaps(MAPS);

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
type Located = Place & { map: string };
// Steps refill like a bucket: STEP_BURST at most, one more every RUN_MS (running is the fastest pace).
type Pace = { tokens: number; at: number };
// The other messages a member sends refill the same way, each kind at its own pace.
const LIMITS = { chat: { burst: 5, ms: 1200 }, gesture: { burst: 3, ms: 800 }, use: { burst: 2, ms: 1500 }, pin: { burst: 3, ms: 10_000 }, screen: { burst: 4, ms: 2000 }, media: { burst: 6, ms: 500 }, signal: { burst: 80, ms: 25 } } satisfies Record<string, { burst: number; ms: number }>;
type Limited = keyof typeof LIMITS;

export class TavernRoom extends Room<{ state: TavernState; client: TavernClient }> {
  maxClients = 60;
  state = new TavernState();
  private paces = new Map<string, Pace>();
  private limits = new Map<string, Pace>(); // keyed by kind and session
  private history: ChatLine[] = [];
  private lineId = 0;
  // The notes on each board, by the board's thing id. They survive a restart when TAVERNA_DATA is set.
  private boards = new Map<string, Note[]>(Object.entries(load<Record<string, Note[]>>('murais', {})));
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
    this.onMessage('step', (client: TavernClient, message: Partial<Record<keyof StepMessage, unknown>>) => this.walk(client, message));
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
    });
  }

  // A member who is already in the room (another window, a reload) takes over that avatar's place;
  // anyone else arrives at the first map's gate.
  onJoin(client: TavernClient) {
    const member = client.auth;
    if (!member) return;
    let place = this.arrival();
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
    this.state.travelers.set(client.sessionId, new Traveler({
      memberId: member.id, name: member.name, species: member.species, className: member.className, emblem: member.emblem, level: member.level,
      ...place, seq: 0, run: false, mic: false, cam: false,
    }));
    this.paces.set(client.sessionId, { tokens: STEP_BURST, at: Date.now() });
  }

  // Removes the member's old avatar and tells where it stood.
  private takeOver(sessionId: string): Located | null {
    const old = this.state.travelers.get(sessionId);
    this.forget(sessionId);
    return old && isDir(old.dir) && maps[old.map] ? { map: old.map, x: old.x, y: old.y, dir: old.dir } : null;
  }

  private arrival(): Located {
    const { spawns = [] } = maps[FIRST_MAP];
    const taken = new Set([...this.state.travelers.values()].filter(traveler => traveler.map === FIRST_MAP).map(traveler => `${traveler.x},${traveler.y}`));
    const spawn = spawns.find(spot => !taken.has(`${spot.x},${spot.y}`)) ?? spawns[Math.floor(Math.random() * spawns.length)];
    return { map: FIRST_MAP, x: spawn.x, y: spawn.y, dir: 'up' };
  }

  // A step is applied with the same rules the browser predicts with; the step number is acknowledged
  // even when the step is refused, so the browser knows to fall back to the server's position.
  private walk(client: TavernClient, message: Partial<Record<keyof StepMessage, unknown>>) {
    const traveler = this.state.travelers.get(client.sessionId), pace = this.paces.get(client.sessionId);
    const map = maps[traveler?.map ?? ''], seq = message?.seq;
    if (!traveler || !pace || !map || !isDir(message?.dir) || typeof seq !== 'number' || !Number.isInteger(seq) || seq <= traveler.seq || seq > 0x7fffffff) return;
    const now = Date.now();
    pace.tokens = Math.min(STEP_BURST, pace.tokens + (now - pace.at) / RUN_MS);
    pace.at = now;
    if (pace.tokens >= 1) {
      pace.tokens -= 1;
      const next = step(map, traveler, message.dir);
      traveler.map = next.map; traveler.x = next.x; traveler.y = next.y; traveler.dir = next.dir;
      traveler.run = message.run === true;
    }
    traveler.seq = seq;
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

  // The thing the traveler stands by, if it is the one the browser names.
  private thingFor(client: TavernClient, id: unknown) {
    const traveler = this.state.travelers.get(client.sessionId);
    const thing = traveler ? maps[traveler.map]?.thingAt(traveler.x, traveler.y) : null;
    return traveler && thing && thing.id === id ? { traveler, thing } : null;
  }

  // Space by the dice table rolls a die (a d20 unless another of the table's is asked for); by the
  // dartboard it throws a dart. Either way everyone hears how it went.
  private use(client: TavernClient, message: { thing?: unknown; sides?: unknown } | null) {
    const found = this.thingFor(client, message?.thing);
    if (!found || !this.allow(client.sessionId, 'use')) return;
    const { traveler, thing } = found;
    if (thing.kind === 'dados') {
      const dice = { count: 1, sides: TABLE_DICE.includes(message?.sides as number) ? message?.sides as number : 20, bonus: 0 };
      this.say(client.sessionId, traveler, 'dado', rollText(dice, roll(dice, sides => randomInt(1, sides + 1))));
    } else if (thing.kind === 'dardos') {
      this.say(client.sessionId, traveler, 'dardo', throwDart(() => randomInt(0, 1_000_000) / 1_000_000).text);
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
    if (!found || found.thing.kind !== 'mural' || !text || !client.auth || !this.allow(client.sessionId, 'pin')) return;
    const { traveler, thing } = found, notes = this.boards.get(thing.id) ?? [];
    notes.push({ id: randomUUID(), memberId: client.auth.id, name: traveler.name, emblem: traveler.emblem, text, at: Date.now() });
    this.boards.set(thing.id, notes.slice(-NOTES_KEPT));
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
    save('murais', () => boards);
  }

  private say(sessionId: string, traveler: Traveler, kind: ChatKind, text: string) {
    const line: ChatLine = { id: ++this.lineId, sessionId, name: traveler.name, emblem: traveler.emblem, map: traveler.map, kind, text, at: Date.now() };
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
    if (this.replaced.has(sessionId)) return;
    const reconnection = this.allowReconnection(client, 'manual');
    this.waiting.set(sessionId, { reconnection, timeout: this.clock.setTimeout(() => this.stopWaiting(sessionId)?.reject(), RECONNECT_SECONDS * 1000) });
  }

  onReconnect(client: TavernClient) {
    this.stopWaiting(client.sessionId);
  }

  onLeave(client: TavernClient) {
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

  private forget(sessionId: string) {
    this.state.travelers.delete(sessionId);
    this.paces.delete(sessionId);
    for (const kind of Object.keys(LIMITS)) this.limits.delete(`${kind}:${sessionId}`);
  }
}
