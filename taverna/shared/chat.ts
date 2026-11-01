// The Taverna's chat: what members say and the dice they roll. The browser cleans a line before sending
// it and the room server cleans it again (the authority) and rolls the dice itself, so nobody picks
// their own numbers.

export const CHAT_MAX = 200;
// Lines the room keeps for whoever arrives.
export const CHAT_HISTORY = 40;

// A line someone said, dice they rolled, a dart they threw, or how the bebeholder took their cuddle.
export type ChatKind = 'fala' | 'dado' | 'dardo' | 'carinho';
// One line of the chat, heard in the whole headquarters. `map` is where the speaker stood: the ones on
// that map also see it in a balloon over the speaker's head.
export type ChatLine = { id: number; sessionId: string; name: string; emblem: string; map: string; kind: ChatKind; text: string; at: number; thingId?:string };

// Plain text on one line: control and direction-override characters out, spaces collapsed, at most
// `max` characters (emoji count as one).
export function cleanText(value: unknown, max = CHAT_MAX) {
  if (typeof value !== 'string') return '';
  const text = value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, ' ').replace(/\s+/g, ' ').trim();
  return [...text].slice(0, max).join('').trim();
}

// Dice in the usual notation: "d20", "2d6+3", "1d8 - 1". Up to 20 dice of 2 to 100 sides.
export type Dice = { count: number; sides: number; bonus: number };
export function parseDice(value: string): Dice | null {
  const match = value.replace(/\s+/g, '').toLowerCase().match(/^(\d{0,2})d(\d{1,3})([+-]\d{1,3})?$/);
  if (!match) return null;
  const count = match[1] ? Number(match[1]) : 1, sides = Number(match[2]), bonus = Number(match[3] ?? 0);
  return count >= 1 && count <= 20 && sides >= 2 && sides <= 100 ? { count, sides, bonus } : null;
}

// "/rolar 2d6+3", "/r d8" or just "/rolar" (a d20) typed in the chat; null for anything else.
export function diceCommand(text: string): Dice | null {
  const match = text.match(/^\/(?:rolar|r)(?:\s+(.+))?$/i);
  return match ? parseDice(match[1] ?? 'd20') : null;
}

// `random(sides)` picks a face from 1 to `sides`.
export function roll(dice: Dice, random: (sides: number) => number) {
  const faces = Array.from({ length: dice.count }, () => random(dice.sides));
  return { faces, total: faces.reduce((sum, face) => sum + face, 0) + dice.bonus };
}

export const diceName = ({ count, sides, bonus }: Dice) => `${count}d${sides}${bonus > 0 ? `+${bonus}` : bonus < 0 ? bonus : ''}`;

// "rolou 2d6+3: 10 (4 + 3 + 3)"; a lone d20 that lands on 20 or 1 says so.
export function rollText(dice: Dice, { faces, total }: { faces: number[]; total: number }) {
  const parts = [...faces.map(String), ...(dice.bonus ? [`${dice.bonus > 0 ? '+' : '−'} ${Math.abs(dice.bonus)}`] : [])];
  const detail = parts.length > 1 ? ` (${parts.join(' + ').replace(/\+ ([+−])/g, '$1')})` : '';
  const natural = dice.count === 1 && dice.sides === 20 ? (faces[0] === 20 ? ' · 20 natural!' : faces[0] === 1 ? ' · 1 natural…' : '') : '';
  return `rolou ${diceName(dice)}: ${total}${detail}${natural}`;
}
