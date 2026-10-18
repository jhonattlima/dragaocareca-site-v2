// What TMDB knows about a film: art, runtime, genres, director and cast, and where it streams in Brazil
// (TMDB's watch providers come from JustWatch, which has to be credited wherever they are shown).
// Needs TMDB_API_KEY: the v3 key or the v4 read token, both free at themoviedb.org. DC_TMDB_URL points the
// lookup somewhere else in tests. Without a key the film page simply goes without this part.
const IMAGES = 'https://image.tmdb.org/t/p/';
const FRESH_MS = 3 * 86400000; // streaming catalogs change; check again every few days
const RETRY_MS = 6 * 3600000; // after a failure, leave TMDB alone for a while

const key = () => String($os.getenv('TMDB_API_KEY') || '').trim();
const enabled = () => !!key();

function get(path, params) {
  const secret = key();
  const bearer = secret.length > 40; // v4 read tokens are long JWTs; v3 keys are 32 characters
  const base = (String($os.getenv('DC_TMDB_URL') || '').trim() || 'https://api.themoviedb.org/3').replace(/\/+$/, '');
  const query = Object.keys(params).map(name => name + '=' + encodeURIComponent(params[name]));
  if (!bearer) query.push('api_key=' + encodeURIComponent(secret));
  const headers = { accept: 'application/json' };
  if (bearer) headers.Authorization = 'Bearer ' + secret;
  const res = $http.send({ url: base + path + '?' + query.join('&'), method: 'GET', headers, timeout: 8 });
  if (res.statusCode !== 200 || !res.json) throw new Error('TMDB respondeu ' + res.statusCode);
  return res.json;
}

const image = (size, path) => (path ? IMAGES + size + path : '');
const providers = list => (Array.isArray(list) ? list : [])
  .slice().sort((a, b) => (a.display_priority || 0) - (b.display_priority || 0))
  .map(item => ({ name: String(item.provider_name || ''), logo: image('w92', item.logo_path) }))
  .filter(item => item.name).slice(0, 8);

// The TMDB id for a catalog entry: the one the team set, else the best match for title and year.
function find(title, year) {
  const results = (get('/search/movie', { query: title, year: year || '', language: 'pt-BR', include_adult: 'false' }).results || []);
  const sameYear = results.find(item => String(item.release_date || '').slice(0, 4) === String(year));
  const pick = sameYear || results[0];
  return pick ? Number(pick.id) : 0;
}

function lookup(id) {
  const data = get('/movie/' + id, { language: 'pt-BR', append_to_response: 'watch/providers,credits' });
  const credits = data.credits || {};
  const br = ((data['watch/providers'] || {}).results || {}).BR || {};
  return {
    id: Number(data.id) || id,
    title: String(data.title || ''),
    overview: String(data.overview || ''),
    tagline: String(data.tagline || ''),
    runtime: Number(data.runtime) || 0,
    genres: (data.genres || []).map(item => String(item.name || '')).filter(Boolean).slice(0, 4),
    director: (credits.crew || []).filter(item => item.job === 'Director').map(item => String(item.name || '')).slice(0, 2),
    cast: (credits.cast || []).slice(0, 4).map(item => String(item.name || '')).filter(Boolean),
    poster: image('w500', data.poster_path),
    backdrop: image('w1280', data.backdrop_path),
    link: String(br.link || ''),
    providers: { stream: providers(br.flatrate), free: providers((br.free || []).concat(br.ads || [])), rent: providers(br.rent), buy: providers(br.buy) },
  };
}

// The stored meta of a film record ({} when there is none yet).
function metaOf(record) {
  try { return JSON.parse(record.getString('meta') || '{}') || {}; } catch (_) { return {}; }
}

function stale(record, now) {
  if (!enabled()) return false;
  const meta = metaOf(record);
  const wanted = record.getInt('tmdb_id');
  const query = record.getString('title') + '|' + record.getInt('year');
  if (meta.error && meta.tried && now - Date.parse(meta.tried) < RETRY_MS) return false;
  if (!meta.fetched) return true;
  if (wanted ? meta.id !== wanted : meta.query !== query) return true;
  return now - Date.parse(meta.fetched) > FRESH_MS;
}

// Refreshes a film's meta in place and saves it. A failure is remembered, so TMDB is not hit on every visit.
function refresh(app, record, now) {
  const old = metaOf(record);
  const query = record.getString('title') + '|' + record.getInt('year');
  const stamp = new Date(now || Date.now()).toISOString();
  try {
    const id = record.getInt('tmdb_id') || (old.query === query && old.id) || find(record.getString('title'), record.getInt('year'));
    if (!id) throw new Error('nenhum filme encontrado');
    const meta = lookup(id);
    meta.query = query; meta.fetched = stamp; meta.tried = stamp;
    record.set('meta', meta);
  } catch (error) {
    app.logger().warn('Filmão: TMDB não respondeu', 'film', record.getString('slug'), 'error', String(error));
    record.set('meta', Object.assign({}, old, { tried: stamp, error: String(error).slice(0, 200) }));
  }
  app.save(record);
}

module.exports = { enabled, metaOf, stale, refresh };
