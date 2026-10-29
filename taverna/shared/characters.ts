// Account ownership is stored by id in PocketBase, never inferred at login from an editable name.
import { LAB_CHARACTERS } from './lab.ts';
export const CHARACTER_IDS = ["galdrim", "are", "astatine", "bron", "darini", "edgar", "frederik", "gus", "junna", "misty", "nuggets", "oria", "rodoy", "tiamat", "troah", "wal", "zores", "molina"] as const;
export type CharacterId = typeof CHARACTER_IDS[number];
export const isCharacterId = (id:unknown):id is CharacterId => typeof id==='string' && CHARACTER_IDS.some(key=>key===id);
export const characterSheet = (id:unknown) => isCharacterId(id) ? id==='molina'?'molina':`${id}-r12` : 'provisorio';
export const CHARACTERS = CHARACTER_IDS.map(id=>({id,name:LAB_CHARACTERS.find(c=>c.id===characterSheet(id))!.name.replace(' · base anterior','')}));
