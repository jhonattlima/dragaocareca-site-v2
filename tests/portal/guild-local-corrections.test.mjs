import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { activatePush, decodePushKey, reminderRequest, withPushDeadline, pushUnavailableReason, PushActivationError } from '../../src/guild/push-client.ts';
import { createEpisodePager, episodePageUrl } from '../../site/src/site/episode-browser.ts';
import { guildLinks } from '../../site/src/lib/host.ts';

const bytes = Uint8Array.from({ length: 65 }, (_, index) => index ? 7 : 4);
const key = Buffer.from(bytes).toString('base64url');
function globals(values) {
  const descriptors = new Map(Object.keys(values).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  for (const [name, value] of Object.entries(values)) Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  return () => { for (const [name, descriptor] of descriptors) descriptor ? Object.defineProperty(globalThis, name, descriptor) : delete globalThis[name]; };
}

test('public Guild login stays on current production origin even with historical GUILD_URL', () => {
  const previous = process.env.GUILD_URL;
  try {
    process.env.GUILD_URL = 'https://guilda.dragaocareca.com';
    assert.equal(guildLinks(new URL('https://dragaocareca.com/')).guildLogin, 'https://dragaocareca.com/login?next=%2Fmembros');
    assert.equal(guildLinks(new URL('https://dragaocareca.com/')).guildBase, 'https://dragaocareca.com/membros');
    assert.equal(guildLinks(new URL('https://www.dragaocareca.com/')).guildLogin, 'https://www.dragaocareca.com/login?next=%2Fmembros');
    process.env.GUILD_URL = 'http://127.0.0.1:4452';
    assert.equal(guildLinks(new URL('http://localhost:4451/')).guildLogin, 'http://127.0.0.1:4452/login?next=%2Fmembros');
    delete process.env.GUILD_URL;
    assert.equal(guildLinks(new URL('http://localhost:4451/')).guildLogin, 'http://localhost:4451/login?next=%2Fmembros');
  } finally { previous === undefined ? delete process.env.GUILD_URL : process.env.GUILD_URL = previous; }
});

test('VAPID accepts browser URL base64 with or without padding and rejects bad EC keys', () => {
  assert.deepEqual(decodePushKey(key), bytes);
  assert.deepEqual(decodePushKey(key + '='), bytes);
  for (const invalid of ['', '%%%secret', 'a', Buffer.alloc(65, 1).toString('base64url'), Buffer.alloc(64, 4).toString('base64url')])
    assert.throws(() => decodePushKey(invalid), error => error.code === 'push_configuration');
});

test('push permission remains a direct gesture, concurrent clicks share one activation, normal Chrome JSON is saved', async () => {
  const calls = [], payload = { endpoint: 'https://fcm.googleapis.com/fcm/send/fixture', expirationTime: null, keys: { p256dh: 'fixture', auth: 'fixture' } };
  const subscription = { options: {}, toJSON: () => payload };
  const registration = { pushManager: { getSubscription: async () => null, subscribe: async options => { calls.push(['subscribe', options]); return subscription; } } };
  const restore = globals({ isSecureContext: true, PushManager: class {},
    Notification: { permission: 'default', requestPermission() { calls.push(['permission']); return Promise.resolve('granted'); } },
    navigator: { serviceWorker: { register: async (...args) => { calls.push(['register', ...args]); return registration; }, ready: Promise.resolve(registration) } },
    fetch: async (_url, init) => { calls.push(['save', JSON.parse(init.body)]); return Response.json({ ok: true }); } });
  try {
    const first = activatePush(key);
    assert.deepEqual(calls, [['permission']], 'permission called synchronously before activation returns');
    const second = activatePush(key);
    assert.equal(first, second);
    await Promise.all([first, second]);
    assert.equal(calls.filter(call => call[0] === 'permission').length, 1);
    assert.equal(calls.filter(call => call[0] === 'subscribe').length, 1);
    assert.deepEqual(calls.find(call => call[0] === 'save')[1], { subscription: payload });
  } finally { restore(); }
});

test('denied/dismissed permission never registers SW or saves', async () => {
  let permission = 'default', registrations = 0;
  const restore = globals({ isSecureContext: true, PushManager: class {},
    Notification: { permission: 'default', requestPermission: async () => permission },
    navigator: { serviceWorker: { register: async () => { registrations++; }, ready: new Promise(() => {}) } },
    fetch: async () => { throw new Error('unexpected save'); } });
  try {
    await assert.rejects(activatePush(key), error => error.code === 'push_dismissed');
    permission = 'denied';
    await assert.rejects(activatePush(key), error => error.code === 'push_denied');
    assert.equal(registrations, 0);
  } finally { restore(); }
});

test('permission blocked by browser reports settings guidance and insecure contexts do not prompt', async () => {
  const restore = globals({ isSecureContext: false, Notification: { permission: 'denied' }, PushManager: class {}, navigator: { serviceWorker: {} } });
  try {
    assert.match(pushUnavailableReason(), /HTTPS/);
    await assert.rejects(activatePush(key), error => error.code === 'push_unavailable');
    globalThis.isSecureContext = true;
    assert.match(pushUnavailableReason(), /permissões deste site/);
  } finally { restore(); }
});

test('a stuck service worker step times out without pretending subscription succeeded', async () => {
  await assert.rejects(withPushDeadline(new Promise(() => {}), 2), error => error instanceof PushActivationError && error.code === 'push_timeout');
});

test('a backend refusal is not reported as activation success and retry reuses the browser subscription', async () => {
  let saves = 0, subscriptions = 0;
  const subscription = { options: {}, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/fixture', keys: {} }) };
  const registration = { pushManager: { getSubscription: async () => subscription, subscribe: async () => { subscriptions++; return subscription; } } };
  const restore = globals({ isSecureContext: true, PushManager: class {},
    Notification: { permission: 'granted', requestPermission: async () => 'granted' },
    navigator: { serviceWorker: { register: async () => registration, ready: Promise.resolve(registration) } },
    fetch: async () => ++saves === 1 ? Response.json({ error: 'Origem ainda não habilitada.', code: 'notification_origin_not_allowed' }, { status: 403 }) : Response.json({ ok: true }) });
  try {
    await assert.rejects(activatePush(key), error => error.code === 'notification_origin_not_allowed');
    await activatePush(key);
    assert.equal(subscriptions, 0); assert.equal(saves, 2);
  } finally { restore(); }
});

test('HTTP 200 without an explicit valid acknowledgement cannot activate notifications', async () => {
  const subscription = { options: {}, toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/fixture', keys: {} }) };
  const registration = { pushManager: { getSubscription: async () => subscription } };
  let reply;
  const restore = globals({ isSecureContext: true, PushManager: class {},
    Notification: { permission: 'granted', requestPermission: async () => 'granted' },
    navigator: { serviceWorker: { register: async () => registration, ready: Promise.resolve(registration) } },
    fetch: async () => reply() });
  try {
    for (const response of [() => new Response('<html>wrong upstream</html>', { headers: { 'Content-Type': 'text/html' } }),
      () => Response.json(null), () => Response.json({ error: 'not saved' }), () => Response.json({ ok: false }),
      () => Response.json({ ok: true, error: 'contradictory reply' })]) {
      reply = response;
      await assert.rejects(activatePush(key), error => error.code === 'notification_response_invalid');
    }
    reply = () => Response.json({ ok: true });
    await activatePush(key);
  } finally { restore(); }
});

test('notification reads validate the DTO and normalize actual nullable/ISO legacy notice fields', async () => {
  let payload = { enabled: true, pushReady: false, publicKey: '', notifications: [
    { id: 'old', title: null, body: null, path: null, read: 0, at: null, slot: 'old' },
    { id: 'new', title: 'Olá', body: 'Bem-vindo', path: '/quests', read: true, at: '2026-12-07T12:00:00.000Z' },
  ] };
  const restore = globals({ fetch: async () => Response.json(payload) });
  try {
    const data = await reminderRequest();
    assert.deepEqual(data.notifications[0], { id: 'old', title: 'Lembrete da Guilda', body: '', path: '/quests', read: false, at: 0 });
    assert.equal(data.notifications[1].at, Date.parse('2026-12-07T12:00:00.000Z'));
    const good = payload;
    for (const invalid of [null, {}, { error: 'failed' }, { ...good, enabled: 'true' },
      { ...good, pushReady: undefined }, { ...good, publicKey: null }, { ...good, notifications: {} },
      { ...good, notifications: [{ id: 'bad', read: false, at: 'yesterday' }] },
      { ...good, notifications: [{ id: 'bad', read: false, at: 1, title: {} }] }]) {
      payload = invalid;
      await assert.rejects(reminderRequest(), error => error.code === 'notification_response_invalid');
    }
  } finally { restore(); }
});

test('catalog pager serializes concurrent calls, deduplicates and retains the same next page after failure', async () => {
  let finish, fail = true, requests = 0;
  const appended = [];
  const pager = createEpisodePager(['1'], '/podcast?pagina=2', async () => {
    requests++;
    if (fail) throw Error('offline');
    return new Promise(resolve => { finish = resolve; });
  }, entries => appended.push(...entries.map(entry => entry.id)));
  await assert.rejects(pager.more(), /offline/);
  assert.equal(pager.next, '/podcast?pagina=2'); assert.equal(pager.busy, false);
  fail = false;
  const first = pager.more();
  assert.equal(pager.busy, true); assert.equal((await pager.more()).skipped, true);
  finish({ entries: [{ id: '1', value: 1 }, { id: '2', value: 2 }, { id: '2', value: 2 }], next: null });
  assert.equal((await first).added, 1); assert.deepEqual(appended, ['2']);
  assert.equal(requests, 2); assert.equal(pager.next, null); assert.equal((await pager.more()).skipped, true);
});

test('catalog fetch never crosses origin, changes filter, or silently skips pages', () => {
  const current = new URL('https://dragaocareca.com/podcast?q=gelo&quadro=rpg');
  const filters = JSON.stringify(['gelo', 'rpg']);
  assert.equal(episodePageUrl('/podcast?q=gelo&quadro=rpg&pagina=2#episodios', current, 2, filters), 'https://dragaocareca.com/podcast?q=gelo&quadro=rpg&pagina=2');
  for (const invalid of ['https://elsewhere.example/podcast?q=gelo&quadro=rpg&pagina=2', 'https://user:password@dragaocareca.com/podcast?q=gelo&quadro=rpg&pagina=2', '/podcast?q=gelo&quadro=rpg&pagina=3', '/podcast?q=fogo&quadro=rpg&pagina=2', '/podcast?q=gelo&pagina=2', '/login?q=gelo&quadro=rpg&pagina=2'])
    assert.throws(() => episodePageUrl(invalid, current, 2, filters));
});

test('notification remount and BFCache restore recover one active lifecycle and one dismissal toast', async () => {
  class Element extends EventTarget {
    dataset = {}; children = []; open = false; parent = null; textContent = '';
    append(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } }
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(node => node !== this); }
    setAttribute() {}
    close() { this.open = false; }
    showModal() { this.open = true; }
    get firstElementChild() { return this.children[0] || null; }
  }
  const root = new Element(), host = new Element(), dialog = new Element(), status = new Element(), enable = new Element(), later = new Element();
  root.dataset = { member: 'fixture', base: '' };
  root.querySelector = selector => ({ '.guild-toasts': host, dialog, '[data-invite-status]': status, '[data-notification-enable]': enable })[selector];
  root.querySelectorAll = () => [later];
  const document = new EventTarget();
  document.visibilityState = 'visible'; document.querySelector = selector => selector === '[data-guild-notifications]' ? root : null;
  document.createElement = () => new Element();
  const window = new EventTarget(); window.self = window; window.top = window;
  const storage = new Map();
  let reads = 0;
  const restore = globals({ document, window, localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    fetch: async () => { reads++; return Response.json({ enabled: true, pushReady: false, publicKey: '', notifications: [] }); } });
  try {
    const path = new URL('../../src/guild/notifications.ts', import.meta.url);
    const source = stripTypeScriptTypes(fs.readFileSync(path, 'utf8')).replace("'./push-client'", JSON.stringify(new URL('../../src/guild/push-client.ts', import.meta.url).href));
    const { mountNotifications } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    mountNotifications(); mountNotifications();
    await new Promise(resolve => setImmediate(resolve));
    dialog.open = true; later.dispatchEvent(new Event('click')); later.dispatchEvent(new Event('click'));
    assert.equal(host.children.length, 1);
    assert.equal(host.children[0].dataset.noticeId, 'tiamat-later');
    document.dispatchEvent(new Event('astro:before-swap'));
    dialog.open = true; later.dispatchEvent(new Event('click'));
    assert.equal(host.children.length, 1, 'cleanup removed the remaining click handler');
    const before = reads;
    const restored = new Event('pageshow'); Object.defineProperty(restored, 'persisted', { value: true });
    window.dispatchEvent(restored); await new Promise(resolve => setImmediate(resolve));
    assert.equal(reads, before + 1, 'BFCache return refreshes the stopped lifecycle');
    dialog.open = true; later.dispatchEvent(new Event('click')); assert.equal(host.children.length, 1);
    window.dispatchEvent(new Event('pagehide'));
    window.dispatchEvent(restored); await new Promise(resolve => setImmediate(resolve));
    assert.equal(reads, before + 2, 'the global pageshow handler is bound only once');
    dialog.open = true; later.dispatchEvent(new Event('click')); assert.equal(host.children.length, 1);
  } finally { document.dispatchEvent(new Event('astro:before-swap')); restore(); }
});

test('returning from Android/browser permissions re-enables activation without reloading the page', async () => {
  class Element extends EventTarget {
    dataset = {}; children = []; checked = false; disabled = true; textContent = '';
    replaceChildren() { this.children = []; }
    append(...nodes) { this.children.push(...nodes); }
    classList = { toggle() {} };
  }
  const list = new Element(), enabled = new Element(), push = new Element(), status = new Element();
  const document = new EventTarget(), window = new EventTarget();
  document.visibilityState = 'visible';
  document.querySelector = selector => ({ '[data-reminders-list]': list, '[data-reminders-enabled]': enabled, '[data-reminders-push]': push, '[data-reminders-status]': status })[selector];
  document.createElement = () => new Element();
  const permission = { permission: 'denied' };
  let reads = 0;
  const restore = globals({ document, window, isSecureContext: true, PushManager: class {}, Notification: permission,
    navigator: { serviceWorker: {} }, fetch: async () => { reads++; return Response.json({ enabled: true, pushReady: true, publicKey: key, notifications: [] }); } });
  try {
    const path = new URL('../../src/guild/notification-settings.ts', import.meta.url);
    const source = stripTypeScriptTypes(fs.readFileSync(path, 'utf8')).replace("'./push-client'", JSON.stringify(new URL('../../src/guild/push-client.ts', import.meta.url).href));
    const { mountNotificationSettings } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    mountNotificationSettings(); await new Promise(resolve => setImmediate(resolve));
    assert.equal(push.disabled, true); assert.match(status.textContent, /bloqueadas/);
    permission.permission = 'default'; window.dispatchEvent(new Event('focus'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(push.disabled, false);
    document.dispatchEvent(new Event('astro:before-swap'));
    const before = reads; window.dispatchEvent(new Event('focus'));
    await new Promise(resolve => setImmediate(resolve)); assert.equal(reads, before);
  } finally { document.dispatchEvent(new Event('astro:before-swap')); restore(); }
});

test('late notification reads cannot overwrite a saved preference or a newer focus refresh', async () => {
  class Element extends EventTarget {
    dataset = {}; children = []; checked = false; disabled = false; textContent = '';
    replaceChildren() { this.children = []; }
    append(...nodes) { this.children.push(...nodes); }
    classList = { toggle() {} };
  }
  const list = new Element(), enabled = new Element(), push = new Element(), status = new Element();
  const document = new EventTarget(), window = new EventTarget(); document.visibilityState = 'visible';
  document.querySelector = selector => ({ '[data-reminders-list]': list, '[data-reminders-enabled]': enabled, '[data-reminders-push]': push, '[data-reminders-status]': status })[selector];
  document.createElement = () => new Element();
  const data = value => ({ enabled: value, pushReady: true, publicKey: key, notifications: [] });
  let reads = 0, resolveInitial, resolveOldFocus, saved;
  const restore = globals({ document, window, isSecureContext: true, PushManager: class {},
    Notification: { permission: 'default' }, navigator: { serviceWorker: {} },
    fetch: async (_url, init) => {
      if (init?.method === 'POST') { saved = JSON.parse(init.body).enabled; return Response.json({ ok: true }); }
      reads++;
      // Intentionally ignore AbortSignal to prove the generation guard too.
      if (reads === 1) return new Promise(resolve => { resolveInitial = () => resolve(Response.json(data(true))); });
      if (reads === 3) return new Promise(resolve => { resolveOldFocus = () => resolve(Response.json(data(true))); });
      return Response.json(data(false));
    } });
  try {
    const path = new URL('../../src/guild/notification-settings.ts', import.meta.url);
    const source = stripTypeScriptTypes(fs.readFileSync(path, 'utf8')).replace("'./push-client'", JSON.stringify(new URL('../../src/guild/push-client.ts', import.meta.url).href)) + '\n// deferred-read regression';
    const { mountNotificationSettings } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    mountNotificationSettings();
    enabled.checked = false; enabled.dispatchEvent(new Event('change'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(saved, false); assert.equal(enabled.checked, false);
    resolveInitial(); await new Promise(resolve => setImmediate(resolve));
    assert.equal(enabled.checked, false, 'a pre-mutation read cannot revert the new preference');
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('focus'));
    await new Promise(resolve => setImmediate(resolve));
    resolveOldFocus(); await new Promise(resolve => setImmediate(resolve));
    assert.equal(enabled.checked, false, 'the newest focus response wins');
  } finally { document.dispatchEvent(new Event('astro:before-swap')); restore(); }
});
