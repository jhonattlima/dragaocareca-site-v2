// Which sprite sheet each traveler walks as, decided in the browser from the character's name. Sheets
// live in public/taverna/sprites (npm run taverna:sprite -- <name>, see taverna/arte/README.md); a
// character joins this list once theirs is there. Everyone else walks as the provisional one.
export const PROVISIONAL_SHEET = 'provisorio';
export const SHEETS = ['galdrim', 'molina'];

// "Galdrim", "galdrim " and "Gáldrim" all walk as galdrim.
export const sheetKey = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const sheetFor = (name: string) => (SHEETS.includes(sheetKey(name)) ? sheetKey(name) : PROVISIONAL_SHEET);
