import { schema, t, type SchemaType } from '@colyseus/schema';

// What every browser in the room sees about each traveler. Positions are grid cells; `seq` is the last
// step the server has applied for that traveler, which the traveler's own browser uses to reconcile.
export const Traveler = schema({
  memberId: t.string(),
  name: t.string(),
  species: t.string(),
  className: t.string(),
  emblem: t.string(),
  level: t.uint8(),
  x: t.uint8(),
  y: t.uint8(),
  dir: t.string(),
  seq: t.uint32(),
}, 'Traveler');
export type Traveler = SchemaType<typeof Traveler>;

// Travelers keyed by their connection (session id), so the same member never shows up twice.
export const TavernState = schema({
  travelers: t.map(Traveler),
}, 'TavernState');
export type TavernState = SchemaType<typeof TavernState>;
