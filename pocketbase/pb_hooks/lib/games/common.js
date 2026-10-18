// Shared by the daily games: the Brasília calendar, seeded draws, accent folding and the episode list.
const OFFSET = 3 * 3600000; // Brasília has had no daylight saving since 2019.
const DAY_MS = 86400000;
const EPOCH = Date.parse('2026-01-01T00:00:00Z');

function today(now) { return new Date((now || Date.now()) - OFFSET).toISOString().slice(0, 10); }
// 1 on 2026-01-01: the "#n" shown on each day's puzzle, and the index into the content lists.
function dayNumber(day) { return Math.round((Date.parse(day + 'T00:00:00Z') - EPOCH) / DAY_MS) + 1; }
// The instant a day starts in Brasília.
function dayStart(day) { return Date.parse(day + 'T00:00:00Z') + OFFSET; }

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// Seeded generator (mulberry32): the same seed always draws the same puzzle.
function seeded(seed) {
  let a = hash(String(seed));
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const swap = copy[i]; copy[i] = copy[j]; copy[j] = swap; }
  return copy;
}
// A fixed shuffle of a content list, walked one item a day: nothing repeats until the list runs out.
function ofTheDay(list, game, day) { return shuffle(list, seeded(game))[(dayNumber(day) - 1 + list.length * 1000) % list.length]; }

const PLAIN = { 'Á': 'A', 'À': 'A', 'Â': 'A', 'Ã': 'A', 'Ä': 'A', 'É': 'E', 'È': 'E', 'Ê': 'E', 'Ë': 'E', 'Í': 'I', 'Ì': 'I', 'Î': 'I', 'Ï': 'I', 'Ó': 'O', 'Ò': 'O', 'Ô': 'O', 'Õ': 'O', 'Ö': 'O', 'Ú': 'U', 'Ù': 'U', 'Û': 'U', 'Ü': 'U', 'Ç': 'C', 'Ñ': 'N' };
// Upper case without accents: how words and names are compared.
function fold(text) { return String(text || '').toUpperCase().replace(/[ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ]/g, c => PLAIN[c]); }

// A refusal the member should read (bad guess, already answered…), as opposed to a crash.
function fail(message) { const error = new Error(message); error.game = true; throw error; }

// The episode list from the podcast's public API, kept for half an hour (a stale copy beats none).
function episodes(app) {
  const store = app.store();
  const cached = store.get('dc:episodes');
  let hit = null;
  if (cached) { try { hit = JSON.parse(cached); } catch (_) {} }
  if (hit && Date.now() - hit.at < 30 * 60000) return hit.list;
  const base = (String($os.getenv('DC_EPISODES_URL') || '').trim() || 'https://api.dragaocareca.com/v1/public').replace(/\/+$/, '');
  try {
    const res = $http.send({ url: base + '/episodes', method: 'GET', timeout: 10 });
    const rows = res.statusCode === 200 && Array.isArray(res.json) ? res.json : null;
    if (rows) {
      const list = rows.map(row => ({
        id: Number(row.episodeId), title: String(row.title || ''), summary: String(row.summary || ''), date: String(row.pubDate || ''),
        guests: (row.guests || []).map(guest => String((guest && guest.name) || '').trim()).filter(Boolean), audio: String(row.audioUrl || ''),
      })).filter(row => row.id > 0 && row.title);
      store.set('dc:episodes', JSON.stringify({ at: Date.now(), list }));
      return list;
    }
    app.logger().warn('Jogos: a API de episódios respondeu sem lista', 'status', res.statusCode);
  } catch (error) {
    app.logger().warn('Jogos: falha ao buscar os episódios', 'error', String(error));
  }
  return hit ? hit.list : [];
}

module.exports = { today, dayNumber, dayStart, seeded, shuffle, ofTheDay, fold, fail, episodes };
