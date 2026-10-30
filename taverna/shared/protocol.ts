// What the browser and the room server say to each other, besides the synced state (src/state.ts).
import type { Dir } from './movement.ts';

export const ROOM = 'taverna';
// Close code for a member's older window when they open the Taverna somewhere else.
export const REPLACED = 4100;
// How long the room keeps a dropped member's avatar while their browser tries to reconnect.
export const RECONNECT_SECONDS = 20;

// One step towards `dir`. `seq` grows by one per step, so the browser can tell which steps the server
// applied; `run` says the traveler is running, so the others see them run too.
// `side`, across `dir`, makes the step diagonal; `dir` (the main way) is where the character faces.
export type StepMessage = { dir: Dir; seq: number; run?: boolean; side?: Dir };
