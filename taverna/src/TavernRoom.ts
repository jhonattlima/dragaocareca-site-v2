import { ErrorCode, Room, ServerError, type Client } from '@colyseus/core';
import { SEDE } from '../shared/map.ts';
import { compileMap, isDir, step, STEP_BURST, STEP_MS } from '../shared/movement.ts';
import { RECONNECT_SECONDS, REPLACED, type StepMessage } from '../shared/protocol.ts';
import { readTicket, tavernSecret, type Ticket } from '../shared/ticket.ts';
import { TavernState, Traveler } from './state.ts';

const map = compileMap(SEDE);

// How long a dropped connection keeps its place before the avatar leaves.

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
// Steps refill like a bucket: STEP_BURST at most, one more every STEP_MS.
type Pace = { tokens: number; at: number };

export class TavernRoom extends Room<{ state: TavernState; client: TavernClient }> {
  maxClients = 60;
  state = new TavernState();
  private paces = new Map<string, Pace>();
  // Sessions closed because the member opened the Taverna elsewhere: gone at once, no reconnection.
  private replaced = new Set<string>();

  onAuth(_client: TavernClient, options: { ticket?: unknown }) {
    const secret = tavernSecret();
    const ticket = secret ? readTicket(options?.ticket, secret) : null;
    if (!ticket || !claimNonce(ticket)) throw new ServerError(ErrorCode.AUTH_FAILED, 'Ingresso inválido ou vencido. Recarregue a página.');
    return ticket;
  }

  onCreate() {
    this.onMessage('step', (client: TavernClient, message: Partial<Record<keyof StepMessage, unknown>>) => this.walk(client, message));
  }

  onJoin(client: TavernClient) {
    const member = client.auth;
    if (!member) return;
    for (const other of this.clients) {
      if (other === client || other.auth?.id !== member.id) continue;
      this.replaced.add(other.sessionId);
      this.forget(other);
      other.leave(REPLACED, 'A Taverna foi aberta em outra janela.');
    }
    const taken = new Set([...this.state.travelers.values()].map(traveler => `${traveler.x},${traveler.y}`));
    const spawn = map.spawns.find(spot => !taken.has(`${spot.x},${spot.y}`)) ?? map.spawns[Math.floor(Math.random() * map.spawns.length)];
    this.state.travelers.set(client.sessionId, new Traveler({
      memberId: member.id, name: member.name, species: member.species, className: member.className, emblem: member.emblem, level: member.level,
      x: spawn.x, y: spawn.y, dir: 'up', seq: 0,
    }));
    this.paces.set(client.sessionId, { tokens: STEP_BURST, at: Date.now() });
  }

  // A step is applied with the same rules the browser predicts with; the step number is acknowledged
  // even when the step is refused, so the browser knows to fall back to the server's position.
  private walk(client: TavernClient, message: Partial<Record<keyof StepMessage, unknown>>) {
    const traveler = this.state.travelers.get(client.sessionId), pace = this.paces.get(client.sessionId);
    const seq = message?.seq;
    if (!traveler || !pace || !isDir(message?.dir) || typeof seq !== 'number' || !Number.isInteger(seq) || seq <= traveler.seq || seq > 0x7fffffff) return;
    const now = Date.now();
    pace.tokens = Math.min(STEP_BURST, pace.tokens + (now - pace.at) / STEP_MS);
    pace.at = now;
    if (pace.tokens >= 1) {
      pace.tokens -= 1;
      const next = step(map, traveler, message.dir);
      traveler.x = next.x; traveler.y = next.y; traveler.dir = next.dir;
    }
    traveler.seq = seq;
  }

  onDrop(client: TavernClient) {
    if (!this.replaced.has(client.sessionId)) this.allowReconnection(client, RECONNECT_SECONDS);
  }

  onLeave(client: TavernClient) {
    this.replaced.delete(client.sessionId);
    this.forget(client);
  }

  private forget(client: TavernClient) {
    this.state.travelers.delete(client.sessionId);
    this.paces.delete(client.sessionId);
  }
}
