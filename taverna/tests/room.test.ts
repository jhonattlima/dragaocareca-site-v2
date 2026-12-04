import {fixtureTicket,fixtureConnectionMember} from './helpers/guild-fixture.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { Client, CloseCode, type Room } from '@colyseus/sdk';
import { createTavernServer } from '../src/server.ts';
import { FIRST_MAP, MAPS, IS_R02 } from '../shared/map.ts';
import { compileMaps, DIRS, findPath, stepDuration, step, STEP_MS, type Dir } from '../shared/movement.ts';
import { REPLACED } from '../shared/protocol.ts';
import type { ChatLine } from '../shared/chat.ts';
import type { GestureEvent } from '../shared/gestures.ts';
import type { Boards } from '../shared/things.ts';
import type { Screening } from '../shared/cinema.ts';
import type { SignalEvent } from '../shared/calls.ts';
import { signTicket } from '../shared/ticket.ts';

const maps = compileMaps(MAPS);
const secret = 'segredo-de-teste-com-mais-de-32-caracteres';
process.env.TAVERNA_SECRET = secret;
const traveler = (id: string, name: string) => ({ id, name, species: 'Draconato', className: 'Bardo', emblem: 'trovador', level: 2 });

async function freePort() {
  const server = createServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  await new Promise(resolve => server.close(resolve));
  return port;
}
// Waits until `check` holds for the room's state (patches arrive every 50 ms).
async function until(check: () => boolean, label: string) {
  for (let i = 0; i < 100; i++) { if (check()) return; await new Promise(resolve => setTimeout(resolve, 20)); }
  assert.fail(`não aconteceu: ${label}`);
}
const me = (room: Room) => room.state?.travelers?.get(room.sessionId);
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
type At = { map: string; x: number; y: number };
// The directions from one place to another, through doors when needed (breadth-first over every map).
function route(from: At, to: At): Dir[] {
  const key = (at: At) => `${at.map}:${at.x},${at.y}`;
  const came = new Map<string, { prev: string; dir: Dir }>([[key(from), { prev: '', dir: 'up' }]]);
  const queue = [from];
  for (let i = 0; i < queue.length && !came.has(key(to)); i++) {
    for (const dir of Object.keys(DIRS) as Dir[]) {
      const next = step(maps[queue[i].map], queue[i], dir);
      if (next.moved && !came.has(key(next))) { came.set(key(next), { prev: key(queue[i]), dir }); queue.push(next); }
    }
  }
  const dirs: Dir[] = [];
  for (let at = key(to); came.get(at)?.prev; at = came.get(at)!.prev) dirs.unshift(came.get(at)!.dir);
  return dirs;
}
const placeOf = (room: Room) => { const { map, x, y, dir } = me(room); return { map, x, y, dir }; };
// leave() waits for the close, which never comes for a room the server already closed.
const close = (room: Room) => (room.connection.isOpen ? room.leave() : Promise.resolve());

test('Taverna: dois membros entram, se veem e andam sincronizados', { timeout: 40000 }, async t => {
  const port = await freePort();
  const server = createTavernServer();
  await server.listen(port, '127.0.0.1');
  const rooms: Room[] = [];
  t.after(async () => { await Promise.all(rooms.map(close)); await server.gracefullyShutdown(false); });
  const url = `http://127.0.0.1:${port}`;
  const join = async (id: string, name: string) => {
    const room = await new Client(url).joinOrCreate('taverna', { ticket: fixtureTicket(traveler(id, name), secret) });
    room.onMessage('*', () => {});
    rooms.push(room);
    return room;
  };

  const health = await fetch(`${url}/saude`);
  assert.equal(health.status, 200);

  const bron = await join('m1', 'Bron'), lusa = await join('m2', 'Lusa');
  const names = () => [...lusa.state.travelers.values()].map(item => item.name).sort().join();
  await until(() => bron.state.travelers.size === 2 && lusa.state.travelers.size === 2, 'os dois na sala');
  const start = { ...me(bron) };
  assert.equal(lusa.state.travelers.get(bron.sessionId).name, 'Bron');
  assert.deepEqual([start.map, me(lusa).map], [FIRST_MAP, FIRST_MAP], 'todo mundo chega pelo portão');
  assert.notDeepEqual([start.x, start.y], [me(lusa).x, me(lusa).y], 'cada um nasce num ponto livre');

  await t.test('um passo de um aparece para o outro e confirma o número do passo', async () => {
    bron.send('step', { dir: 'up', seq: 1 });
    await until(() => lusa.state.travelers.get(bron.sessionId).y === start.y - 1, 'Lusa vê Bron subir');
    assert.equal(me(bron).seq, 1);
    assert.equal(lusa.state.travelers.get(bron.sessionId).run, false);
  });

  await t.test('quem corre aparece correndo para os outros', async () => {
    bron.send('step', { dir: 'down', seq: 2, run: true });
    await until(() => lusa.state.travelers.get(bron.sessionId).run === true, 'Lusa vê Bron correr');
    bron.send('step', { dir: 'up', seq: 3 });
    await until(() => me(bron).seq === 3 && !me(bron).run, 'Bron volta a andar');
    assert.equal(me(bron).y, start.y - 1);
  });

  await t.test('chat: a fala chega limpa a todos, fica no histórico, tem limite de ritmo e /rolar rola no servidor', async () => {
    const heard: ChatLine[] = [];
    lusa.onMessage('chat', (line: ChatLine) => heard.push(line));
    bron.send('chat', { text: `  oi\u0007   pessoal \u202e!  ${'x'.repeat(300)}` });
    bron.send('chat', { text: '   ' });
    bron.send('chat', { text: 42 });
    bron.send('chat', null);
    bron.send('chat', { text: '/rolar 2d6+3' });
    await until(() => heard.length === 2, 'Lusa ouve a fala e a rolagem');
    assert.ok(heard[0].text.startsWith('oi pessoal ! xxx') && [...heard[0].text].length === 200, heard[0].text);
    assert.deepEqual([heard[0].name, heard[0].map, heard[0].kind, heard[0].sessionId], ['Bron', me(bron).map, 'fala', bron.sessionId]);
    const [total, a, b] = heard[1].text.match(/^rolou 2d6\+3: (\d+) \((\d) \+ (\d) \+ 3\)$/)?.slice(1).map(Number) ?? [];
    assert.equal(heard[1].kind, 'dado');
    assert.ok(total === a + b + 3 && a >= 1 && b <= 6, heard[1].text);
    const history = new Promise<ChatLine[]>(resolve => lusa.onMessage('history', resolve));
    lusa.send('sync');
    assert.deepEqual((await history).map(line => line.id), heard.map(line => line.id));
    // Ten lines at once: the burst goes through and the rest is dropped.
    const before = heard.length;
    for (let i = 0; i < 10; i++) bron.send('chat', { text: `linha ${i}` });
    await new Promise(resolve => setTimeout(resolve, 300));
    assert.ok(heard.length - before <= 4 && heard.length - before >= 2, `passaram ${heard.length - before}`);
  });

  await t.test('produção: a troca temporária de personagem é ignorada fora do laboratório',async()=>{
    bron.send('preview-character',{sheet:'molina'});
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(me(bron).previewSheet,'');
  });

  await t.test('gestos: só os da lista, com limite de ritmo, chegam a todos dizendo o mapa', async () => {
    const seen: GestureEvent[] = [];
    lusa.onMessage('gesture', (event: GestureEvent) => seen.push(event));
    bron.send('gesture', { gesture: 'voar' });
    bron.send('gesture', { gesture: 'acenar' });
    bron.send('gesture', null);
    for (let i = 0; i < 5; i++) bron.send('gesture', { gesture: 'dancar' });
    await until(() => seen.length >= 3, 'Lusa vê os gestos');
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.deepEqual(seen.map(event => event.gesture), ['acenar', 'dancar', 'dancar']);
    assert.deepEqual([seen[0].sessionId, seen[0].map], [bron.sessionId, me(bron).map]);
  });

  await t.test('parede: o passo é confirmado sem mover, e passos repetidos ou fora de ordem são ignorados', async () => {
    const before = { ...me(bron) };
    const wall = (Object.keys(DIRS) as Dir[]).find(dir => !maps[before.map].walkable(before.x + DIRS[dir].x, before.y + DIRS[dir].y));
    bron.send('step', { dir: wall, seq: 4 });
    await until(() => me(bron).seq === 4, 'passo 4 confirmado');
    assert.deepEqual([me(bron).x, me(bron).y], [before.x, before.y]);
    bron.send('step', { dir: 'down', seq: 4 });
    bron.send('step', { dir: 'sideways', seq: 9 });
    bron.send('step', { dir: 'down', seq: 3.5 });
    bron.send('step', { dir: 'up', seq: 5 });
    await until(() => me(bron).seq === 5, 'passo 5 confirmado');
    assert.equal(me(bron).y, before.y - 1, 'só o passo 5 contou');
  });

  await t.test('quem dispara passos rápido demais anda no ritmo do servidor', async () => {
    // From the gate path, twelve steps up at once would cross the yard and go through the door.
    const from = { ...me(lusa) };
    for (let seq = 1; seq <= 12; seq++) lusa.send('step', { dir: 'up', seq });
    await until(() => me(lusa).seq === 12, 'todos os passos confirmados');
    const walked = from.y - me(lusa).y;
    assert.equal(me(lusa).x, from.x);
    assert.ok(walked >= 1 && walked <= 5, `andou ${walked} ladrilhos de uma rajada`);
  });

  await t.test('a porta leva ao hall, os outros veem a troca de mapa, e a porta do hall traz de volta', async () => {
    const door = { x: 21, y: 16 };
    let seq = me(bron).seq;
    for (const dir of findPath(maps[FIRST_MAP], me(bron), door)) {
      const pace=stepDuration(maps[me(bron).map]);
      bron.send('step', { dir, seq: ++seq });
      await new Promise(resolve => setTimeout(resolve,pace+15));
    }
    await until(() => me(bron).seq === seq, 'passos até a porta confirmados');
    assert.deepEqual(placeOf(bron), MAPS[FIRST_MAP].portals[0].to);
    await until(() => lusa.state.travelers.get(bron.sessionId).map === 'hall', 'Lusa vê Bron entrar no hall');
    for (const dir of (maps.hall.doorReach?['down']:['down','down']) as Dir[]) {
      const pace=stepDuration(maps[me(bron).map]);
      bron.send('step', { dir, seq: ++seq });
      await new Promise(resolve => setTimeout(resolve,pace+15));
    }
    await until(() => me(bron).seq === seq, 'passos de volta confirmados');
    assert.deepEqual(placeOf(bron), { map: FIRST_MAP, x: 21, y: 18, dir: 'down' });
  });

  await t.test('livro de recados: ao lado dele dá para deixar recado, só o autor tira, e longe dele nada acontece', async () => {
    const boards: Boards[] = [], heard: ChatLine[] = [];
    lusa.onMessage('boards', (value: Boards) => boards.push(value));
    lusa.onMessage('chat', (line: ChatLine) => heard.push(line));
    bron.send('pin', { thing: 'livro-de-recados', text: 'de longe' });
    bron.send('use', { thing: 'mesa-de-dados' });
    let seq = me(bron).seq;
    const counter = IS_R02 ? { map: 'hall', x: 16, y: 10 } : { map: 'hall', x: 8, y: 9 };
    for (const dir of route(placeOf(bron), counter)) { const pace=stepDuration(maps[me(bron).map],true);bron.send('step', { dir, seq: ++seq, run: true }); await sleep(pace+15); }
    await until(() => me(bron).seq === seq, 'Bron chega ao balcão do hall');
    assert.deepEqual([me(bron).map, me(bron).x, me(bron).y], [counter.map, counter.x, counter.y]);
    bron.send('pin', { thing: 'mesa-de-dados', text: 'mesa errada' });
    bron.send('pin', { thing: 'livro-de-recados', text: '  Sessão na sexta, 20h!  ' });
    await until(() => boards.length === 1, 'Lusa vê o recado');
    const [note, ...others] = boards[0]['livro-de-recados'];
    assert.deepEqual([note.name, note.memberId, note.text, others.length], ['Bron', 'm1', 'Sessão na sexta, 20h!', 0]);
    lusa.send('unpin', { thing: 'livro-de-recados', note: note.id });
    await sleep(150);
    assert.equal(boards.length, 1, 'Lusa não tira o recado do Bron');
    bron.send('unpin', { thing: 'livro-de-recados', note: note.id });
    await until(() => boards.length === 2, 'o recado sai');
    assert.deepEqual(boards[1]['livro-de-recados'], []);
    const results:{ok:boolean;message:string}[]=[];bron.onMessage('board-result',(r:{ok:boolean;message:string})=>results.push(r));
    bron.send('pin',{thing:'livro-de-recados',text:'Outro no mesmo dia'});await until(()=>results.length===1,'servidor recusa burlar a cota');assert.equal(results[0].ok,false);assert.match(results[0].message,/hoje/);assert.equal(boards.length,2);
    assert.equal(heard.length, 0, 'de longe a mesa de dados não rola');
  });

  await t.test('cinema: perto da tela escolhe o vídeo, pausa, avança e desliga; longe dela, nada', async () => {
    const shows: (Screening | null)[] = [];
    lusa.onMessage('screening', (value: Screening | null) => shows.push(value));
    const video = 'https://youtu.be/dQw4w9WgXcQ', thing = 'tela-do-cinema';
    lusa.send('screen', { thing, video });
    let seq = me(bron).seq;
    for (const dir of route(placeOf(bron), { map: 'cinema', x: 23, y: maps.cinema.painting ? 9 : 6 })) { const pace=stepDuration(maps[me(bron).map],true);bron.send('step', { dir, seq: ++seq, run: true }); await sleep(pace+15); }
    await until(() => me(bron).seq === seq, 'Bron chega à tela do cinema');
    assert.equal(shows.length, 0, 'Lusa, longe da tela, não muda nada');
    bron.send('screen', { thing, video: 'não é link' });
    bron.send('screen', { thing, video });
    await until(() => shows.length === 1, 'o filme começa');
    assert.deepEqual([shows[0]?.videoId, shows[0]?.playing], ['dQw4w9WgXcQ', true]);
    await sleep(300);
    bron.send('screen', { thing, action: 'pause' });
    await until(() => shows.length === 2, 'pausa');
    const paused = shows[1]!;
    assert.ok(!paused.playing && paused.offset >= 0.25 && paused.offset < 2, `parou em ${paused.offset}`);
    bron.send('screen', { thing, action: 'forward' });
    await until(() => shows.length === 3, 'avança');
    assert.equal(shows[2]?.offset, paused.offset + 15);
    const synced = new Promise<Screening | null>(resolve => { const off = lusa.onMessage('screening', value => { off(); resolve(value); }); });
    lusa.send('sync');
    assert.equal((await synced)?.offset, paused.offset + 15, 'quem chega vê o mesmo ponto');
    await sleep(1600);
    bron.send('screen', { thing, action: 'stop' });
    await until(() => shows.at(-1) === null, 'desliga');
  });

  await t.test('chamadas: microfone e câmera aparecem para todos, e o sinal só passa entre quem está no mesmo mapa', async () => {
    const cris = await join('m5', 'Cris');
    await until(() => cris.state.travelers?.get(lusa.sessionId) !== undefined, 'Cris vê a Lusa');
    const got: SignalEvent[] = [];
    cris.onMessage('signal', (event: SignalEvent) => got.push(event));
    lusa.send('media', { mic: true, cam: 'sim' });
    await until(() => cris.state.travelers.get(lusa.sessionId)?.mic === true, 'Cris vê o microfone da Lusa ligado');
    assert.equal(cris.state.travelers.get(lusa.sessionId).cam, false);
    const offer = { description: { type: 'offer', sdp: 'v=0' } };
    lusa.send('signal', { to: cris.sessionId, signal: { candidate: 'x'.repeat(20_000) } });
    lusa.send('signal', { to: 'ninguem', signal: offer });
    lusa.send('signal', { to: cris.sessionId, signal: 'texto' });
    bron.send('signal', { to: cris.sessionId, signal: offer });
    lusa.send('signal', { to: cris.sessionId, signal: offer });
    await until(() => got.length >= 1, 'Cris recebe a oferta da Lusa');
    await sleep(200);
    assert.notEqual(me(bron).map, me(cris).map);
    assert.deepEqual(got, [{ from: lusa.sessionId, signal: offer }]);
    lusa.send('media', { mic: false, cam: false });
    await cris.leave();
    rooms.splice(rooms.indexOf(cris), 1);
    await until(() => !lusa.state.travelers.has(cris.sessionId) && !me(lusa).mic, 'Cris saiu e o microfone da Lusa desligou');
  });

  await t.test('ingresso inválido, vencido ou repetido não entra', async () => {
    await assert.rejects(new Client(url).joinOrCreate('taverna', { ticket: 'qualquer.coisa' }));
    await assert.rejects(new Client(url).joinOrCreate('taverna', {}));
    await assert.rejects(new Client(url).joinOrCreate('taverna', { ticket: fixtureTicket(traveler('m3', 'Velho'), secret, Date.now() - 61_000) }));
    const once = fixtureTicket(traveler('m4', 'Uma vez'), secret);
    rooms.push(await new Client(url).joinOrCreate('taverna', { ticket: once }));
    await assert.rejects(new Client(url).joinOrCreate('taverna', { ticket: once }));
  });

  await t.test('abrir em outra janela tira a janela antiga, o avatar não fica duplicado e continua onde estava', async () => {
    const left = new Promise<number>(resolve => bron.onLeave(code => resolve(code)));
    const place = placeOf(bron);
    const again = await join('m1', 'Bron');
    assert.equal(await left, REPLACED);
    await until(() => me(again) !== undefined, 'a janela nova recebe o avatar');
    assert.deepEqual(placeOf(again), place);
    await until(() => names() === 'Bron,Lusa,Uma vez', `Lusa vê só um Bron (vê ${names()})`);
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(names(), 'Bron,Lusa,Uma vez');
  });

  await t.test('uma queda de conexão volta para o mesmo avatar, no mesmo lugar', async () => {
    const before = { ...me(lusa) };
    // The client only reconnects rooms joined a few seconds ago or more; this one is younger.
    lusa.reconnection.minUptime = 0;
    const back = new Promise(resolve => lusa.onReconnect(() => resolve(undefined)));
    lusa.connection.close(CloseCode.MAY_TRY_RECONNECT);
    await back;
    await until(() => me(lusa) !== undefined, 'Lusa de volta na sala');
    assert.deepEqual([me(lusa).x, me(lusa).y], [before.x, before.y]);
    assert.equal(names(), 'Bron,Lusa,Uma vez');
  });

  await t.test('recarregar a página não deixa o avatar antigo esperando a reconexão', async () => {
    // A reload drops the old connection without a goodbye, so the room holds that avatar for a
    // reconnection; the member coming back in a new connection takes its place at once.
    const old = rooms.at(-1)!;
    const dropped = new Promise(resolve => old.onLeave(resolve));
    old.connection.close(1000);
    await dropped;
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.equal(names(), 'Bron,Lusa,Uma vez', 'o avatar espera a reconexão');
    const place = { ...lusa.state.travelers.get(old.sessionId) };
    const back = await join('m1', 'Bron');
    await until(() => lusa.state.travelers.has(back.sessionId), 'Lusa vê o Bron que voltou');
    assert.deepEqual(placeOf(back), { map: place.map, x: place.x, y: place.y, dir: place.dir }, 'volta para onde estava');
    assert.equal(names(), 'Bron,Lusa,Uma vez', 'Lusa vê só um Bron');
    assert.ok(!lusa.state.travelers.has(old.sessionId), 'o avatar antigo saiu');
  });
});
