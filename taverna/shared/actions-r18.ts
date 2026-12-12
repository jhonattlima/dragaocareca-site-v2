import type {Gesture} from './gestures.ts';
const ACTIONS:Record<string,Gesture[]>={
"benan-danti-r18":["especial","combate","dano","nocaute"],
"cooper-r18":["combate","dano","nocaute"],
"dairiki-r18":["combate","dano","nocaute"],
"papaco-r18":["combate","dano","nocaute"],
"odac-r18":["combate","dano","nocaute"],
"seyffert-r18":["combate","dano","nocaute"],
"kandrik-r18":["combate","dano","nocaute"],
"sora-r18":["especial","combate","dano","nocaute"],
"kavartu-r18": ["combate","dano","nocaute"],
"mana-francis-r18": ["combate","dano","nocaute"],
"ultra-mesmo-r18": ["combate","dano","nocaute"],
"pramex-r18": ["combate","dano","nocaute"],
"mr-flowers-r18": ["combate","dano","nocaute"],
"olziro-r18": ["combate","dano","nocaute"],
"sr-composto-r18": ["combate","dano","nocaute"],
"anya-r18": ["combate","dano","nocaute"],
  "aleph-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "are-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "astatine-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "bron-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "darini-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "diego-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "edgar-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "filha-jaci-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "fpmilk-r18": [
    "especial",
    "combate",
    "dano",
    "nocaute"
  ],
  "frederik-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "galdrim-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "gus-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "junna-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "misty-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "nuggets-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "oria-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "rodoy-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "rodrigo-humano-r18": [
    "especial",
    "combate",
    "dano",
    "nocaute"
  ],
  "tiamat-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "troah-r18": [
    "especial",
    "dano",
    "nocaute"
  ],
  "wal-r18": [
    "combate",
    "dano",
    "nocaute"
  ],
  "zores-r18": [
    "combate",
    "dano",
    "nocaute"
  ]
};
export const extraActionsFor=(sheet:string)=>ACTIONS[sheet]??[];
