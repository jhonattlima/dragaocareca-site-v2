declare const __TAVERNA_LAB__: boolean | undefined;
export const IS_TAVERNA_LAB=(typeof __TAVERNA_LAB__!=='undefined' && __TAVERNA_LAB__===true)
  || (typeof process!=='undefined' && process.env.TAVERNA_LAB==='1');
export const LAB_CHARACTERS=[
  {id:'galdrim-r08',name:'Galdrim · poses novas',detail:'Parado, caminhada, aceno, sentar e expressões do pacote atual.'},
  {id:"are-r09",name:"ARE",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"bron-r09",name:"Bron",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"darini-r09",name:"Darini",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"frederik-r09",name:"Frederik",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"gus-r09",name:"Gus",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"junna-r09",name:"Junna",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"misty-r09",name:"Misty",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"nuggets-r09",name:"Nuggets",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"oria-r09",name:"Oria",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"rodoy-r09",name:"Rodoy",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"tiamat-r09",name:"Tiamat",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"troah-r09",name:"Troah",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:"zores-r09",name:"Zores",detail:'Poses prontas: movimento, aceno, assento e expressões.'},
  {id:'galdrim',name:'Galdrim · base anterior',detail:'Versão preservada para comparar e voltar.'},
  {id:'molina',name:'Molina · base disponível',detail:'Folha anterior; animações próprias ainda serão revisadas.'},
] as const;
export const isLabCharacter=(value:unknown):value is typeof LAB_CHARACTERS[number]['id']=>
  typeof value==='string' && LAB_CHARACTERS.some(c=>c.id===value);

// Vico left the Guild: never auto-include him when more source art becomes available.
export const EXCLUDED_LAB_CHARACTERS=['vico','jheni','guilherme-m','adalbonero','aurin','baldur','lusa'] as const;
export const labCharacterScale=(sheet:string)=>sheet==='galdrim-r08'?1.2:1;
