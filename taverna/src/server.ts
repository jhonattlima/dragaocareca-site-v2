// Real-time server of the Taverna: one Colyseus room where the Guild's members walk around the
// headquarters together. The site hands out the entry tickets (src/pages/api/taverna/ticket.ts).
import { createServer } from 'node:http';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { presenceAuthorized, presenceCount } from './presence.ts';
import { ROOM } from '../shared/protocol.ts';
import { TavernRoom } from './TavernRoom.ts';

export function createTavernServer() {
  const http = createServer();
  const server = new Server({
    // A call's offer with video runs past the transport's default 4 KB per message.
    transport: new WebSocketTransport({ server: http, maxPayload: 32 * 1024 }),
    greet: false,
    express: app => { app.get('/saude', (_req: unknown, res: { json(body: unknown): void }) => { res.json({ ok: true }); });
      app.get('/presence', (req:{headers:Record<string,string|string[]|undefined>}, res:{setHeader(name:string,value:string):void;status(code:number):{json(value:unknown):void};json(value:unknown):void}) => {
        res.setHeader('Cache-Control','no-store');
        if (!presenceAuthorized(req.headers['x-tavern-key'])) return res.status(403).json({error:'Acesso negado.'});
        return res.json({count:presenceCount()});
      }); },
  });
  server.define(ROOM, TavernRoom);
  server.define('tavernav2', TavernRoom);
  return server;
}
