import {HEIGHT_FACTORS} from './height-factors-r18.ts';
declare const __TAVERNA_LAB__: boolean | undefined;
export const IS_TAVERNA_LAB=(typeof __TAVERNA_LAB__!=='undefined' && __TAVERNA_LAB__===true)
  || (typeof process!=='undefined' && process.env.TAVERNA_LAB==='1');
export const LAB_CHARACTERS=[
  {
    "id": "aleph-r18",
    "name": "Aleph",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "are-r18",
    "name": "ARE",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "astatine-r18",
    "name": "Astatine",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "bron-r18",
    "name": "Bron",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "darini-r18",
    "name": "Darini",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "diego-r18",
    "name": "Diego",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "edgar-r18",
    "name": "Edgar",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "filha-jaci-r18",
    "name": "Filha de Jaci",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "fpmilk-r18",
    "name": "FPMilk",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "frederik-r18",
    "name": "Frederik",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "galdrim-r18",
    "name": "Galdrim",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "gus-r18",
    "name": "Gus",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "junna-r18",
    "name": "Junna",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "misty-r18",
    "name": "Misty",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "nuggets-r18",
    "name": "Nuggets",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "oria-r18",
    "name": "Ória",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "rodoy-r18",
    "name": "Rodoy",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "rodrigo-humano-r18",
    "name": "Rodrigo Molina",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "tiamat-r18",
    "name": "Tiamat",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "troah-r18",
    "name": "Troah",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "wal-r18",
    "name": "Wal Killer",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "zores-r18",
    "name": "Zores",
    "detail": "Arte em alta resolução; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "anya-r18",
    "name": "Anya",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "sr-composto-r18",
    "name": "Sr. Composto",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "olziro-r18",
    "name": "Olziro",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "mr-flowers-r18",
    "name": "Mr. Flowers",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "pramex-r18",
    "name": "Pramex",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "ultra-mesmo-r18",
    "name": "Ultra Mesmo",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
  {
    "id": "mana-francis-r18",
    "name": "Mana Francis",
    "detail": "R4 (entrega final): poses-chave candidatas, aguardando revisão artística; porte conforme ALTURAS-ELENCO.md."
  },
{id:"benan-danti-r18",name:"Benan Danti",detail:"Humano feiticeiro/bardo · porte médio."},
{id:"cooper-r18",name:"Cooper",detail:"Humano guerreiro · porte médio."},
{id:"dairiki-r18",name:"Dairiki",detail:"Porte médio; animações completas."},
{id:"papaco-r18",name:"Papaco",detail:"Personagem de Eliel; porte médio."},
{id:"odac-r18",name:"Odac",detail:"Porte médio; monóculo no olho esquerdo."},
{id:"seyffert-r18",name:"Seyffert",detail:"Paladino humano de André Seyffert; porte médio; quatro vistas nativas."},
{id:"kandrik-r18",name:"Kandrik",detail:"Kobold ladino de Marcos Ribas; porte baixo; quatro vistas nativas."},
{id:"sora-r18",name:"Sora",detail:"Humano bardo/pirata · porte médio."},
{id:"kavartu-r18",name:"Kavartu",detail:"Porte baixo; animações completas."},
{id:"opicutim-invisivel",name:"Opicutim",detail:"Teleouvinte invisível; reações por emojis, sem arte corporal."}
] as const;
export const isLabCharacter=(value:unknown):value is typeof LAB_CHARACTERS[number]['id']=>
  typeof value==='string' && LAB_CHARACTERS.some(c=>c.id===value);

// Vico left the Guild: never auto-include him when more source art becomes available.
export const EXCLUDED_LAB_CHARACTERS=['vico','jheni','guilherme-m','adalbonero','aurin','baldur','lusa'] as const;
// Height authority: taverna/arte/ALTURAS-ELENCO.md. Bitmap density never changes world height.
export const spriteDensity=(sheet:string)=>/-r(?:12|18)$/.test(sheet)?2:1;
export const spriteFeet=(sheet:string)=>sheet.endsWith('-r18')?340/384:sheet.endsWith('-r12')?244/256:92/96;
const heightCategoryScale=(sheet:string,species='')=>{
 const id=sheet.replace(/-r\d+$/,''),race=species.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 if(['junna','misty','oria','zores','gus','rodoy','kavartu','kandrik'].includes(id))return .9;
 if(['aleph','rodrigo-urso','olziro'].includes(id))return 1.5;
 if(['mollie','mollie-yorkshire','anya-yorkshire'].includes(id))return .72; // Canvas normalizado pela menor pose em 02/11; ver docs/MOLLIE-ESCALA.json.
 if(['pramex-dog','pramex-cao'].includes(id))return .6;
 if(LAB_CHARACTERS.some(c=>c.id.replace(/-r\d+$/,'')===id))return 1.2;
 if(/halfling|hafling|fada|fairy|goblin|gnom|anao|dwarf|guaxin/.test(race))return .9;
 if(/gigante|giant|orc/.test(race))return 1.5;
 return 1.2;
};

// Pets walking after their owner (taverna/arte/ALTURAS-ELENCO.md): Mollie after Anya, the cão after Pramex.
export const COMPANIONS:Record<string,string>={'anya-r18':'anya-yorkshire-r18','pramex-r18':'pramex-cao-r18'};
export const labCharacterScale=(sheet:string,species='')=>heightCategoryScale(sheet,species)*(HEIGHT_FACTORS[sheet]??1);
