// Which sprite sheet each traveler walks as, decided in the browser from the character's name. Sheets
// live in public/taverna/sprites (npm run taverna:sprite -- <name>, see taverna/arte/README.md); a
// character joins this list once theirs is there. Everyone else walks as the provisional one.
export const PROVISIONAL_SHEET = 'provisorio';
export const SHEETS = ['galdrim', 'molina'];

// "Galdrim", "galdrim " and "Gáldrim" all walk as galdrim.
export const sheetKey = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const sheetFor = (name: string) => (SHEETS.includes(sheetKey(name)) ? sheetKey(name) : PROVISIONAL_SHEET);

// The approved V2 cast. Name aliases resolve a visual, never account identity.
export const MODERN_SHEETS=['galdrim-r12', 'are-r12', 'astatine-r12', 'bron-r12', 'darini-r12', 'edgar-r12', 'frederik-r12', 'gus-r12', 'junna-r12', 'misty-r12', 'nuggets-r12', 'oria-r12', 'rodoy-r12', 'tiamat-r12', 'troah-r12', 'wal-r12', 'zores-r12'];
const MODERN_ALIASES:Record<string,string>={oria:'oria',vikt:'oria','rafael-darini':'darini','frederik-snayder':'frederik','wal-killer':'wal','mipratti':'astatine','mirian':'astatine','dial':'nuggets','igor':'nuggets','may':'misty'};
export function modernSheetFor(name:string){const key=sheetKey(name),id=MODERN_ALIASES[key]??key;return MODERN_SHEETS.includes(`${id}-r12`)?`${id}-r12`:sheetFor(name);}
