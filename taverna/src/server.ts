// Real-time server of the Taverna: one Colyseus room where the Guild's members walk around the
// headquarters together. The site hands out the entry tickets (src/pages/api/taverna/ticket.ts).
import { createServer } from 'node:http';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM } from '../shared/protocol.ts';
import { TavernRoom } from './TavernRoom.ts';

export function createTavernServer() {
  const http = createServer();
  const server = new Server({
    transport: new WebSocketTransport({ server: http }),
    greet: false,
    express: app => { app.get('/saude', (_req: unknown, res: { json(body: unknown): void }) => { res.json({ ok: true }); }); },
  });
  server.define(ROOM, TavernRoom);
  return server;
}
