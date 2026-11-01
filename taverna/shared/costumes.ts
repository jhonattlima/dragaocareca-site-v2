// Temporary and reversible. Texture/animation keys and account identity stay unchanged.
export const TEMPORARY_COSTUMES:Readonly<Record<string,string>>={'rodoy-r18':'rodoy-natal-v2-r18'};
export const costumeAtlas=(sheet:string)=>TEMPORARY_COSTUMES[sheet]??sheet;
