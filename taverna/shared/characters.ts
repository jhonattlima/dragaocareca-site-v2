// Immutable account IDs; visual revisions never change account ownership.
import { LAB_CHARACTERS } from './lab.ts';
export const CHARACTER_IDS = ["aleph", "are", "astatine", "bron", "darini", "diego", "edgar", "filha-jaci", "fpmilk", "frederik", "galdrim", "gus", "junna", "misty", "nuggets", "oria", "rodoy", "tiamat", "troah", "wal", "zores", "molina", "anya", "sr-composto", "olziro", "mr-flowers", "pramex", "ultra-mesmo", "mana-francis", "opicutim", "kavartu", "sora", "benan-danti", "cooper", "dairiki", "papaco", "odac", "seyffert", "kandrik"] as const;
export type CharacterId = typeof CHARACTER_IDS[number];
export const isCharacterId = (id:unknown):id is CharacterId => typeof id==='string' && CHARACTER_IDS.some(key=>key===id);
export const characterSheet=(id:unknown)=>id==='opicutim'?'opicutim-invisivel':isCharacterId(id)?`${id==='molina'?'rodrigo-humano':id}-r18`:'provisorio';
export const CHARACTERS=CHARACTER_IDS.map(id=>({id,name:LAB_CHARACTERS.find(c=>c.id===characterSheet(id))!.name}));
