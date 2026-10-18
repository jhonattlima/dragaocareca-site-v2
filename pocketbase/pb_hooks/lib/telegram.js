// "Log in with Telegram" (OpenID Connect, free): Telegram hands back the member's verified phone number,
// which is matched against the phone the team registered in /admin/portal. The client secret never leaves PocketBase.
const rules = require(__hooks + '/lib/rules.js');
const ISSUER = 'https://oauth.telegram.org';

function env(name) { return String($os.getenv(name) || '').trim(); }
// TELEGRAM_OAUTH_URL only exists so tests can stand in for Telegram.
function base() { return (env('TELEGRAM_OAUTH_URL') || ISSUER).replace(/\/+$/, ''); }
function config() {
  const clientId = env('TELEGRAM_CLIENT_ID');
  return clientId && env('TELEGRAM_CLIENT_SECRET') ? { clientId, authUrl: base() + '/auth' } : null;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
// The JSVM has no btoa; credentials are plain ASCII.
function base64(text) {
  let out = '';
  for (let i = 0; i < text.length; i += 3) {
    const a = text.charCodeAt(i), b = text.charCodeAt(i + 1), c = text.charCodeAt(i + 2);
    const n = (a << 16) | ((b || 0) << 8) | (c || 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63] + (isNaN(b) ? '=' : ALPHABET[(n >> 6) & 63]) + (isNaN(c) ? '=' : ALPHABET[n & 63]);
  }
  return out;
}
function form(values) {
  return Object.keys(values).map(key => encodeURIComponent(key) + '=' + encodeURIComponent(values[key])).join('&');
}

// Returns [profile, error]. error: 'config' | 'exchange' | 'token' | 'phone' | 'member'.
function login(app, code, verifier, redirectUri) {
  const settings = config();
  if (!settings) return [null, 'config'];
  if (!code || !verifier || !redirectUri) return [null, 'exchange'];
  let res;
  try {
    res = $http.send({
      url: base() + '/token', method: 'POST', timeout: 10,
      headers: { 'Authorization': 'Basic ' + base64(settings.clientId + ':' + env('TELEGRAM_CLIENT_SECRET')), 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: settings.clientId, code_verifier: verifier }),
    });
  } catch (error) {
    app.logger().warn('Telegram: falha ao trocar o código', 'error', String(error));
    return [null, 'exchange'];
  }
  if (res.statusCode !== 200 || !res.json || !res.json.id_token) {
    app.logger().warn('Telegram recusou o código', 'status', res.statusCode, 'body', toString(res.body));
    return [null, 'exchange'];
  }
  // The ID token came straight from Telegram's token endpoint over TLS, authenticated with our secret,
  // so the TLS check stands in for the signature (OpenID Connect Core 3.1.3.7); the claims are still checked.
  let claims;
  try { claims = $security.parseUnverifiedJWT(res.json.id_token); } catch (_) { return [null, 'token']; }
  const audience = Array.isArray(claims.aud) ? claims.aud.map(String) : [String(claims.aud)];
  if (claims.iss !== ISSUER || audience.indexOf(settings.clientId) < 0 || !(Number(claims.exp) * 1000 > Date.now())) return [null, 'token'];
  const digits = String(claims.phone_number || '').replace(/\D/g, '');
  const phone = digits && claims.phone_number_verified !== false ? rules.normalizePhone('+' + digits) : '';
  if (!phone) return [null, 'phone'];
  let profile = null;
  try { profile = app.findFirstRecordByFilter('dc_profiles', 'phone = {:phone} && status = "active"', { phone }); } catch (_) {}
  return profile ? [profile, null] : [null, 'member'];
}

module.exports = { config, login, base64 };
