/// <reference path="../pb_data/types.d.ts" />
// "Entrar com Telegram" routes, called by the Astro server (PocketBase is not exposed publicly).
routerAdd('GET', '/api/dc/telegram/config', e => {
  const settings = require(__hooks + '/lib/telegram.js').config();
  return e.json(200, settings || { clientId: '' });
});

routerAdd('POST', '/api/dc/telegram/login', e => {
  const body = e.requestInfo().body || {};
  const result = require(__hooks + '/lib/telegram.js').login(e.app, String(body.code || ''), String(body.verifier || ''), String(body.redirectUri || ''));
  if (!result[0]) return e.json(result[1] === 'member' ? 404 : 400, { ok: false, error: result[1], hint: result[2] || '' });
  return $apis.recordAuthResponse(e, result[0], 'telegram');
});
