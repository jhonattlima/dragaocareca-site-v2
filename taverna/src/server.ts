// Real-time server of the Taverna: one Colyseus room where the Guild's members walk around the
// headquarters together. The site hands out the entry tickets (src/pages/api/taverna/ticket.ts).
import { createServer } from 'node:http';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { presenceAuthorized, presenceCount } from './presence.ts';
import { ROOM } from '../shared/protocol.ts';
import { TavernRoom } from './TavernRoom.ts';
import { releaseMetadata } from './release.ts';
import { flushAll } from './store.ts';

export function createTavernServer() {
  let draining = false;
  const http = createServer();
  const server = new Server({
    // The entrypoint owns bounded, observable shutdown and exit status.
    gracefullyShutdown: false,
    // A call's offer with video runs past the transport's default 4 KB per message.
    transport: new WebSocketTransport({ server: http, maxPayload: 32 * 1024 }),
    greet: false,
    express: app => { app.get('/saude', (_req: unknown, res: { status(code: number): { json(body: unknown): void }; setHeader(key: string, value: string): void; json(body: unknown): void }) => {
        res.setHeader('Cache-Control', 'no-store');
        if (draining) return res.status(503).json({ ok: false, draining: true, release: releaseMetadata() });
        res.json({ ok: true, draining: false, release: releaseMetadata() });
      });
      app.get('/presence', (req:{headers:Record<string,string|string[]|undefined>}, res:{setHeader(name:string,value:string):void;status(code:number):{json(value:unknown):void};json(value:unknown):void}) => {
        res.setHeader('Cache-Control','no-store');
        if (!presenceAuthorized(req.headers['x-tavern-key'])) return res.status(403).json({error:'Acesso negado.'});
        return res.json({count:presenceCount()});
      }); },
  });
  // Colyseus handles SIGTERM/SIGINT: stop matchmaking, drain rooms, then close transport.
  server.onBeforeShutdown(() => { draining = true; });
  server.onShutdown(() => { flushAll(); });
  server.define(ROOM, TavernRoom);
  server.define('tavernav2', TavernRoom);
  return server;
}

const shutdowns = new WeakMap<Server, Promise<void>>();
export function shutdownTavernServer(server: Server) {
  let pending = shutdowns.get(server);
  if (!pending) {
    // Colyseus reports hook errors to logs. Check persistence again so its catch
    // cannot turn a failed final flush into a successful process exit.
    pending = server.gracefullyShutdown(false).then(() => { flushAll(); });
    shutdowns.set(server, pending);
  }
  return pending;
}
