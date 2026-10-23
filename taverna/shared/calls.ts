// Voice and video by proximity: members on the same map who come within CALL_RADIUS cells of each other
// hear (and, with the camera on, see) each other, browser to browser (WebRTC). The call ends past
// HANG_UP_RADIUS, a little farther, so walking along the edge doesn't keep calling and hanging up. The
// room server only passes the browsers' signals along, between members on the same map, and tells
// everyone whose microphone and camera are on. Both start off.
export const CALL_RADIUS = 4;
export const HANG_UP_RADIUS = 6;
// The biggest signal (an offer, an answer or a network candidate) the server passes along, in characters.
export const SIGNAL_MAX = 16_000;

export type MediaState = { mic: boolean; cam: boolean };
// A browser's signal to another: a session description or a network candidate (the server adds `from`).
export type Signal = { description?: { type: string; sdp?: string }; candidate?: unknown };
export type SignalMessage = { to: string; signal: Signal };
export type SignalEvent = { from: string; signal: Signal };

// Louder up close: full volume within two cells, fading to a murmur at the edge of the call.
export const volumeAt = (distance: number) => Math.min(1, Math.max(0.15, 1 - ((distance - 2) / (HANG_UP_RADIUS - 2)) * 0.85));
