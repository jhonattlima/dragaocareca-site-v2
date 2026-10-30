// Shared by PocketBase's JSVM and the Astro domain code.
function supportMonths(periods, today) {
  today = today || new Date(Date.now()-10800000).toISOString().slice(0, 10); // Calendar day in Brasília.
  const parse = text => Date.parse(text.slice(0, 10) + 'T00:00:00Z');
  const ranges = periods.map(p => [parse(p.start_date), parse(p.end_date && p.end_date.slice(0, 10) < today ? p.end_date : today) + 86400000])
    .filter(range => Number.isFinite(range[0]) && Number.isFinite(range[1]) && range[0] < range[1]).sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]); else merged.push(range.slice());
  }
  let whole = 0, days = 0;
  for (const range of merged) {
    const start = new Date(range[0]), end = new Date(range[1]);
    let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth();
    const anchor = n => { const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + n, 1)); d.setUTCDate(Math.min(start.getUTCDate(), new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return +d; };
    if (anchor(months) > range[1]) months--;
    whole += months; days += (range[1] - anchor(months)) / 86400000;
  }
  return whole + Math.floor(days / 30);
}
function validRating(value) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10 && Number.isInteger(value * 2); }
function validDate(value) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value; }
// Brazilian numbers may omit the country code; anything else must start with +.
function normalizePhone(value) {
  const raw = String(value || '').trim();
  let digits = raw.replace(/\D/g, '');
  if (!raw.startsWith('+')) {
    digits = digits.replace(/^0+/, '');
    if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
  }
  return /^[1-9]\d{9,14}$/.test(digits) ? '+' + digits : '';
}
function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return '';
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) return '+55 (' + digits.slice(2, 4) + ') •••••-' + digits.slice(-4);
  return '+' + digits.slice(0, digits.length - 8) + ' ••••-' + digits.slice(-4);
}
// Abilities: up to one per kind; the special one must state its limitation. Returns the clean list or null.
const ABILITY_KINDS = ['especie', 'classe', 'especial'];
function validAbilities(value) {
  let list = value;
  if (typeof list === 'string') { try { list = JSON.parse(list || 'null'); } catch (_) { return null; } }
  if (list === null || list === undefined || list === '') return [];
  if (!Array.isArray(list) || list.length > 3) return null;
  const seen = {}, clean = [];
  for (const item of list) {
    if (!item || ABILITY_KINDS.indexOf(item.kind) < 0 || seen[item.kind]) return null;
    seen[item.kind] = true;
    const name = String(item.name || '').trim(), effect = String(item.effect || '').trim(), limit = String(item.limit || '').trim();
    const focus = item.focus === 'fisico' || item.focus === 'mental' ? item.focus : '';
    if (!name || name.length > 40 || effect.length > 480 || limit.length > 160) return null;
    if (item.kind === 'especial' && !limit) return null;
    clean.push({ kind: item.kind, name, effect, focus, limit: item.kind === 'especial' ? limit : '' });
  }
  return clean.sort((a, b) => ABILITY_KINDS.indexOf(a.kind) - ABILITY_KINDS.indexOf(b.kind));
}
module.exports = { supportMonths, validRating, validDate, normalizePhone, maskPhone, validAbilities };
