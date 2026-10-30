// What the things on the maps do (where they are is in each map module's `things`): the boards take
// notes, the dice table rolls and the dartboard scores. The room server does the rolling and scoring.
import type { ThingKind } from './map.ts';

// What Space (or E) does next to each kind of thing.
export const THING_ACTIONS: Record<ThingKind, string> = {
  mural: 'Ler e deixar recados',
  dados: 'Rolar os dados',
  dardos: 'Atirar um dardo',
  assento:'Sentar',
  teleporte: 'Escolher destino',
  tela: 'Escolher o que passa na tela',
  estatua: 'Ler a placa',
};

// The dice on the table; Space rolls the d20.
export const TABLE_DICE = [4, 6, 8, 10, 12, 20, 100];

// Notes on a board. Whoever stands by it can leave one; only the author takes it down. The board keeps
// the newest NOTES_KEPT.
export const NOTE_MAX = 280;
export const NOTES_KEPT = 40;
export type Note = { id: string; memberId: string; name: string; emblem: string; text: string; at: number };
// Every board's notes, keyed by the board's thing id.
export type Boards = Record<string, Note[]>;

// A dart at the board. `random()` gives a number from 0 to 1, like Math.random.
export function throwDart(random: () => number) {
  const aim = random();
  if (aim < 0.08) return { points: 0, text: 'errou o alvo e acertou a parede' };
  if (aim < 0.13) return { points: 50, text: 'acertou na mosca: 50 pontos!' };
  if (aim < 0.22) return { points: 25, text: 'acertou o anel do centro: 25 pontos' };
  const number = 1 + Math.floor(random() * 20), ring = random();
  if (ring < 0.12) return { points: number * 3, text: `acertou o triplo ${number}: ${number * 3} pontos!` };
  if (ring < 0.24) return { points: number * 2, text: `acertou o duplo ${number}: ${number * 2} pontos` };
  return { points: number, text: `acertou o ${number}: ${number} ${number === 1 ? 'ponto' : 'pontos'}` };
}
