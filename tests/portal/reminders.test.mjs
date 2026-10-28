import test from 'node:test';
import assert from 'node:assert/strict';
import reminders from '../../pocketbase/pb_hooks/lib/reminders.js';
test('lembretes: apenas 10h e 19h de Brasília, inclusive quando a data UTC já virou',()=>{
 assert.deepEqual(reminders.slots(Date.parse('2026-10-28T12:59:59Z')),[]);
 assert.deepEqual(reminders.slots(Date.parse('2026-10-28T13:00:00Z')),['2026-10-28@10']);
 assert.deepEqual(reminders.slots(Date.parse('2026-10-28T22:00:00Z')),['2026-10-28@10','2026-10-28@19']);
 assert.deepEqual(reminders.slots(Date.parse('2026-10-29T01:00:00Z')),['2026-10-28@10','2026-10-28@19']);
});
test('Web Push: recusa destinos internos, credenciais, HTTP e domínios disfarçados',()=>{
 for(const url of ['https://fcm.googleapis.com/fcm/send/a','https://updates.push.services.mozilla.com/wpush/v2/a','https://web.push.apple.com/a','https://wns2.notify.windows.com/a'])assert.equal(reminders.allowedEndpoint(url),true,url);
 for(const url of ['http://fcm.googleapis.com/a','https://127.0.0.1/a','https://fcm.googleapis.com.evil.example/a','https://user@fcm.googleapis.com/a','https://notify.windows.com@127.0.0.1/a'])assert.equal(reminders.allowedEndpoint(url),false,url);
});

test('push não envia lembretes antigos nem anteriores à inscrição do aparelho',()=>{
 const before='2026-10-28 12:00:00.000Z';
 assert.equal(reminders.pushFresh('2026-10-28@10',before,Date.parse('2026-10-28T13:03:00Z')),true);
 assert.equal(reminders.pushFresh('2026-10-28@10',before,Date.parse('2026-10-28T22:00:00Z')),false);
 assert.equal(reminders.pushFresh('2026-10-28@19','2026-10-28 22:01:00.000Z',Date.parse('2026-10-28T22:05:00Z')),false);
 assert.equal(reminders.pushFresh('2026-10-28@19',before,Date.parse('2026-10-28T21:59:00Z')),false);
});
