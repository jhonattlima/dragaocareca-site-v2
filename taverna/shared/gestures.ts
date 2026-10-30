// Gestures a member makes with a number key (1 to 8, in this order) or from the gestures menu. Everyone
// on the same map sees the emoji float up over the head, and some move the body too: waving raises the
// hand, dancing turns around, cheering hops.
export const GESTURES = {
  acenar: { emoji: '👋', label: 'Acenar' },
  brindar: { emoji: '🍺', label: 'Brindar' },
  rir: { emoji: '😂', label: 'Rir' },
  aplaudir: { emoji: '👏', label: 'Aplaudir' },
  amei: { emoji: '❤️', label: 'Amei' },
  dancar: { emoji: '🎶', label: 'Dançar' },
  pensar: { emoji: '🤔', label: 'Pensar' },
  susto: { emoji: '😱', label: 'Susto' },
  bravo: {emoji:'😠',label:'Ficar bravo'},
  especial:{emoji:'✨',label:'Ação especial'},
  combate:{emoji:'⚔️',label:'Combate'},
  dano:{emoji:'💥',label:'Receber dano'},
  nocaute:{emoji:'💫',label:'Nocaute'},
} as const;

export type Gesture = keyof typeof GESTURES;
export const GESTURE_KEYS = Object.keys(GESTURES) as Gesture[];
export const isGesture = (value: unknown): value is Gesture => typeof value === 'string' && Object.hasOwn(GESTURES, value);
// What every browser in the room hears when someone gestures.
export type GestureEvent = { sessionId: string; map: string; gesture: Gesture };

// Nine radial choices keep touch targets readable; additional body actions use buttons below.
export const WHEEL_KEYS=GESTURE_KEYS.slice(0,9);
export const EXTRA_KEYS=GESTURE_KEYS.slice(9);
