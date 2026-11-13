// Tuning for Galdrim na Neve. World units: 40 make a metre; the view is always 540 units tall.

export const TAU = Math.PI * 2;
export const STEP = 1 / 120;
export const VIEW_H = 540;
export const SEG = 16;
export const PX_PER_M = 40;
// The descent's pace, as a share of real time: every arc, gap and chase keeps its shape, only the clock changes.
// It opens calm, quickens with the distance and with a clean flow of tricks (lost on a stumble), up to full speed.
export const PACE = {
  start: 0.9,
  far: 0.96,       // reached at farM metres
  farM: 1600,
  flow: 0.06,      // extra pace at full flow
  max: 1,
  ease: 0.8,       // 1/s: how gently the pace follows (no sudden lurch)
  flowDecay: 0.05, // flow lost per second without tricks
};
// Steady framing (1 was the old close-up), opened only to fit a bear or the avalanche. A phone held upright is narrow:
// farther than this Galdrim would be a speck, so it keeps a closer shot.
export const CAM_ZOOM = { wide: 0.72, tall: 0.86 };

export const PHYS = {
  gravity: 1500,
  slopeGain: 0.62,        // share of gravity along the slope that becomes speed on snow
  drag: 0.00052,          // air drag, v² per unit
  maxLanding: 1100,       // landing can turn a fall into speed, up to this
  pushBelow: 190,         // under this speed Galdrim pushes with his staff
  pushAcc: 420,
  minSpeed: 70,
  jump: 545,              // impulse along the snow's normal
  coyote: 0.1,            // seconds after leaving the snow when a jump still counts
  airDrag: 0.02,
  rotAcc: 46,             // rad/s² while holding: the spin builds up
  rotMax: 10,             // rad/s
  rotDamp: 11,           // 1/s once released: the spin fades (about 50° more), it does not finish itself
  alignAir: 1.1,          // rad/s, a light pull towards the snow below
  alignAssist: 4.2,       // rad/s, only in the last instants and when already close
  assistWindow: 0.16,     // seconds before touching the snow
  assistAngle: 0.42,
  perfectTol: 0.16,       // rad between skis and snow for a perfect landing
  stumbleTol: 0.6,
  crashTol: 1.12,
  heavyImpact: 950,       // speed into the snow that counts as a heavy landing
  railSnap: 0.75,         // rad: worse than this and Galdrim slips off a rail
  railFriction: 0.006,
};

export const SURFACE = {
  snow: { mu: 0.034, name: 'neve' },
  ice: { mu: 0.006, name: 'gelo' },
  rock: { mu: 0.05, name: 'pedra' },
  roof: { mu: 0.045, name: 'telhado' },
  water: { mu: 0.2, name: 'agua' },
} as const;
export type Surface = keyof typeof SURFACE;
export const SURFACES = Object.keys(SURFACE) as Surface[];

export const MAGIC = {
  max: 100,
  crystal: 8,
  rareCrystal: 30,
  rune: 25,
  perFlip: 10,
  perfect: 5,
  railPerSecond: 6,
  shatterCost: 34,
  shatterRange: 640,
  shatterSpeed: 1500,
  tapWindow: 0.17,        // a press shorter than this is a tap (Estilhaço); longer in the air is the Ice Bridge
  bridgeCost: 34,         // mana per second
  bridgeLead: 150,
  bridgeLife: 2.6,
  auraChain: 4,
  auraTime: 5.5,
  auraBoost: 0.12,
};

export const SCORE = {
  crystal: 25,
  rareCrystal: 150,
  rune: 60,
  perfect: 25,
  longAir: 60,
  longAirTime: 1.3,
  nearMiss: 50,
  nearMissGap: 30,
  shatter: 50,
  railPerSecond: 90,
  bridge: 40,
  freezeBear: 200,
  comboIdle: 1.0,          // seconds on the snow without a new trick close the combo
  comboMax: 10,
};

export const flipPoints = (n: number) => (n <= 0 ? 0 : n === 1 ? 100 : n === 2 ? 250 : 500 + (n - 3) * 300);
export const flipName = (n: number) => (n === 1 ? 'Mortal' : n === 2 ? 'Mortal duplo' : n === 3 ? 'Mortal triplo' : `${n} mortais`);

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const band = (a: number, b: number, t: number) => smooth(clamp((t - a) / (b - a), 0, 1));
/** Signed difference a − b wrapped to (−π, π]. */
export const angleDiff = (a: number, b: number) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
};
