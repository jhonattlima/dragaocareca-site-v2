/// <reference path="../pb_data/types.d.ts" />
// Phone sign-in routes, called by the Astro server (PocketBase is not exposed publicly).
routerAdd('GET', '/api/dc/phone/channels', e => e.json(200, { channels: require(__hooks + '/lib/phone.js').channels() }));

routerAdd('POST', '/api/dc/phone/request', e => {
  const body = e.requestInfo().body || {};
  const result = require(__hooks + '/lib/phone.js').request(e.app, String(body.phone || ''), String(body.channel || ''));
  return e.json(result[0], result[1]);
});

routerAdd('POST', '/api/dc/phone/verify', e => {
  const body = e.requestInfo().body || {};
  const record = require(__hooks + '/lib/phone.js').verify(e.app, String(body.phone || ''), String(body.code || ''));
  if (!record) throw new BadRequestError('Código inválido ou expirado.');
  return $apis.recordAuthResponse(e, record, 'otp');
});
