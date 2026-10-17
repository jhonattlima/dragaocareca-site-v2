// One-time codes for phone sign-in, delivered by WhatsApp (Meta Cloud API) or Telegram Gateway.
const rules = require(__hooks + '/lib/rules.js');
const CODE_TTL = 10 * 60 * 1000, RESEND_AFTER = 60 * 1000, WINDOW = 60 * 60 * 1000, MAX_SENDS = 5, MAX_ATTEMPTS = 5;

function env(name) { return String($os.getenv(name) || '').trim(); }
// Local development only: print the code in the PocketBase log instead of sending it.
function devLog() { return env('DC_OTP_DEV_LOG') === 'true'; }
function channels() {
  const list = [];
  if (devLog() || (env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_NUMBER_ID'))) list.push('whatsapp');
  if (devLog() || env('TELEGRAM_GATEWAY_TOKEN')) list.push('telegram');
  return list;
}
function hash(salt, code) { return $security.sha256(salt + ':' + code); }
function post(url, token, payload) {
  return $http.send({ url, method: 'POST', timeout: 10, headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
}
function deliver(channel, phone, code) {
  if (devLog()) { console.log('[guilda] código de acesso para ' + phone + ' via ' + channel + ': ' + code); return true; }
  try {
    if (channel === 'whatsapp') {
      // Authentication template with a copy-code button, approved in Meta Business Manager.
      const res = post('https://graph.facebook.com/' + (env('WHATSAPP_API_VERSION') || 'v23.0') + '/' + env('WHATSAPP_PHONE_NUMBER_ID') + '/messages', env('WHATSAPP_TOKEN'), {
        messaging_product: 'whatsapp', to: phone.slice(1), type: 'template',
        template: { name: env('WHATSAPP_TEMPLATE') || 'codigo_guilda', language: { code: env('WHATSAPP_TEMPLATE_LANG') || 'pt_BR' }, components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ] },
      });
      if (res.statusCode >= 200 && res.statusCode < 300) return true;
      $app.logger().warn('WhatsApp recusou o código', 'status', res.statusCode, 'body', toString(res.body));
    }
    if (channel === 'telegram') {
      const res = post('https://gatewayapi.telegram.org/sendVerificationMessage', env('TELEGRAM_GATEWAY_TOKEN'), { phone_number: phone, code, ttl: CODE_TTL / 1000 });
      if (res.statusCode === 200 && res.json && res.json.ok === true) return true;
      $app.logger().warn('Telegram recusou o código', 'status', res.statusCode, 'body', toString(res.body));
    }
  } catch (error) {
    $app.logger().warn('Falha ao enviar código', 'channel', channel, 'error', String(error));
  }
  return false;
}
function first(app, collection, filter, params) {
  try { return app.findFirstRecordByFilter(collection, filter, params); } catch (_) { return null; }
}

// Returns [status, body]. Unknown numbers get the same answer as known ones.
function request(app, rawPhone, channel) {
  const phone = rules.normalizePhone(rawPhone);
  if (!phone) return [400, { ok: false, error: 'phone' }];
  if (channels().indexOf(channel) < 0) return [400, { ok: false, error: 'channel' }];
  const profile = first(app, 'dc_profiles', 'phone = {:phone} && status = "active"', { phone });
  if (!profile) return [200, { ok: true }];
  const now = Date.now();
  let entry = first(app, 'dc_login_codes', 'phone = {:phone}', { phone });
  if (!entry) { entry = new Record(app.findCollectionByNameOrId('dc_login_codes')); entry.set('phone', phone); }
  if (now - entry.getFloat('window_start') > WINDOW) { entry.set('window_start', now); entry.set('window_count', 0); }
  const wait = Math.max(entry.getFloat('sent_at') + RESEND_AFTER - now, entry.getInt('window_count') >= MAX_SENDS ? entry.getFloat('window_start') + WINDOW - now : 0);
  if (wait > 0) return [429, { ok: false, error: 'wait', retryAfter: Math.ceil(wait / 1000) }];
  const code = $security.randomStringWithAlphabet(6, '0123456789'), salt = $security.randomString(24);
  const sent = deliver(channel, phone, code);
  entry.set('profile_id', profile.id);
  entry.set('channel', channel);
  entry.set('sent_at', now);
  entry.set('window_count', entry.getInt('window_count') + 1);
  entry.set('attempts', 0);
  entry.set('salt', sent ? salt : '');
  entry.set('code_hash', sent ? hash(salt, code) : '');
  entry.set('expires_at', sent ? now + CODE_TTL : 0);
  app.save(entry);
  return sent ? [200, { ok: true }] : [502, { ok: false, error: 'delivery' }];
}

function verify(app, rawPhone, rawCode) {
  const phone = rules.normalizePhone(rawPhone), code = String(rawCode || '').replace(/\D/g, '');
  if (!phone || code.length !== 6) return null;
  const entry = first(app, 'dc_login_codes', 'phone = {:phone}', { phone });
  if (!entry || !entry.getString('code_hash') || entry.getFloat('expires_at') < Date.now() || entry.getInt('attempts') >= MAX_ATTEMPTS) return null;
  entry.set('attempts', entry.getInt('attempts') + 1);
  const valid = $security.equal(entry.getString('code_hash'), hash(entry.getString('salt'), code));
  if (valid) { entry.set('code_hash', ''); entry.set('expires_at', 0); }
  app.save(entry);
  if (!valid) return null;
  const profile = first(app, 'dc_profiles', 'id = {:id} && phone = {:phone} && status = "active"', { id: entry.getString('profile_id'), phone });
  return profile;
}

module.exports = { channels, request, verify };
