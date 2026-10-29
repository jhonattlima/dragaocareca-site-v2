declare const __TAVERNA_LAB__: boolean | undefined;
export const IS_TAVERNA_LAB=(typeof __TAVERNA_LAB__!=='undefined' && __TAVERNA_LAB__===true)
  || (typeof process!=='undefined' && process.env.TAVERNA_LAB==='1');
export const LAB_CHARACTERS=[
  {id:'galdrim-r12',name:'Galdrim',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'are-r12',name:'ARE',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'astatine-r12',name:'Astatine',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'bron-r12',name:'Bron',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'darini-r12',name:'Darini',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'edgar-r12',name:'Edgar',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'frederik-r12',name:'Frederik',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'gus-r12',name:'Gus',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'junna-r12',name:'Junna',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'misty-r12',name:'Misty',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'nuggets-r12',name:'Nuggets',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'oria-r12',name:'Ória',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'rodoy-r12',name:'Rodoy',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'tiamat-r12',name:'Tiamat',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'troah-r12',name:'Troah',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'wal-r12',name:'Wal Killer',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'zores-r12',name:'Zores',detail:'Arte em alta resolução, movimento e expressões revisadas.'},
  {id:'galdrim',name:'Galdrim · base anterior',detail:'Base preservada para comparação.'},
  {id:'molina',name:'Molina · base anterior',detail:'Base anterior disponível; pacote novo ainda pendente.'},
] as const;
export const isLabCharacter=(value:unknown):value is typeof LAB_CHARACTERS[number]['id']=>
  typeof value==='string' && LAB_CHARACTERS.some(c=>c.id===value);

// Vico left the Guild: never auto-include him when more source art becomes available.
export const EXCLUDED_LAB_CHARACTERS=['vico','jheni','guilherme-m','adalbonero','aurin','baldur','lusa'] as const;
// World size is independent from bitmap density. Small races remain slightly shorter.
const smallSheets=new Set(['junna','misty','oria','zores']);
export const spriteDensity=(sheet:string)=>sheet.endsWith('-r12')?2:1;
export const spriteFeet=(sheet:string)=>sheet.endsWith('-r12')?244/256:92/96;
export const labCharacterScale=(sheet:string,species='')=>{
  const id=sheet.replace(/-r\d+$/,''),race=species.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  if(smallSheets.has(id))return 1;
  if(id==='gus')return 1.1;
  if(LAB_CHARACTERS.some(c=>c.id.replace(/-r\d+$/,'')===id))return 1.2;
  if(/halfling|hafling|fada|fairy|goblin|gnom/.test(race))return 1;
  if(/anao|dwarf/.test(race))return 1.1;
  return 1.2;
};
