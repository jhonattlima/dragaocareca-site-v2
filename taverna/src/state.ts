import { schema, t, type SchemaType } from '@colyseus/schema';

// What every browser in the room sees about each traveler. `map` is the map they are on (an id from
// taverna/shared/map.ts) and positions are its grid cells; `seq` is the last step the server has applied
// for that traveler, which the traveler's own browser uses to reconcile; `run` is whether that step was
// running; `mic` and `cam` say whether their microphone and camera are on (taverna/shared/calls.ts).
export const Traveler = schema({
  memberId: t.string(),
  name: t.string(),
  species: t.string(),
  className: t.string(),
  emblem: t.string(),
  level: t.uint8(),
  map: t.string(),
  x: t.uint8(),
  y: t.uint8(),
  dir: t.string(),
  seatId: t.string(),
  characterSheet:t.string(),
  previewSheet:t.string(),
  seq: t.uint32(),
  run: t.boolean(),
  mic: t.boolean(),
  cam: t.boolean(),
}, 'Traveler');
export type Traveler = SchemaType<typeof Traveler>;

// Travelers keyed by their connection (session id), so the same member never shows up twice.
export const TavernState = schema({
  travelers: t.map(Traveler),
}, 'TavernState');
export type TavernState = SchemaType<typeof TavernState>;
