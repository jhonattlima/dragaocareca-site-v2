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
  missao: 'Abrir a missão',
  bebeholder: 'Fazer carinho',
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

// A cuddle for the bebeholder never goes the same way twice: sometimes it loves it (it closes its eye and
// beams, the only moves it has), sometimes it bites, sometimes it says something that changes a life.
// Every line follows "<name> fez carinho no Bebeholder:".
export const BEBEHOLDER_REACTIONS: { happy: boolean; text: string }[] = [
  { happy: true, text: 'ele ronronou feito um gato. Aprovado.' },
  { happy: true, text: 'ele suspirou satisfeito e babou um pouquinho de magia.' },
  { happy: true, text: 'ele gostou tanto que flutuou dois dedos acima do berço.' },
  { happy: true, text: 'ele piscou bem devagar. Na língua dos beholders, isso é "te amo".' },
  { happy: true, text: 'ele fez um barulhinho de chaleira feliz.' },
  { happy: true, text: 'ele encostou a cabecinha na sua mão. Coração derretido com sucesso.' },
  { happy: false, text: 'nhac! Mordeu o seu dedo. Nada pessoal, só fome.' },
  { happy: false, text: 'ele mordeu a sua mão e soltou logo, morrendo de vergonha.' },
  { happy: false, text: 'nhac! Ele confundiu os seus dedos com linguiças.' },
  { happy: false, text: 'ele te mordeu de leve e fingiu que foi outro beholder.' },
  { happy: false, text: 'ele sussurrou: "se um olho se fecha e ninguém vê, ele chegou a piscar?" Você nunca mais será o mesmo.' },
  { happy: false, text: 'ele perguntou: "é você que faz carinho em mim, ou sou eu que deixo?"' },
  { happy: false, text: 'ele olhou fundo nos seus olhos: "você tem dois, eu tenho um. Quem enxerga mais?"' },
  { happy: false, text: 'ele murmurou: "todo dado já caiu antes de ser rolado." Pense nisso.' },
  { happy: false, text: 'ele confessou: "o berço não me prende. O berço sou eu."' },
  { happy: false, text: 'ele perguntou: "se a taverna nunca fecha, ela está mesmo aberta?"' },
  { happy: false, text: 'ele disse: "você não está atrasado. O resto do mundo é que chegou cedo."' },
  { happy: false, text: 'ele espirrou um raio desintegrador minúsculo. Sua sobrancelha já era.' },
  { happy: false, text: 'ele arrotou uma bolha que estourou com cheiro de hidromel.' },
  { happy: false, text: 'ele te encarou sem piscar por dez segundos. Constrangedor.' },
  { happy: false, text: 'ele fingiu que estava dormindo. Muito mal, aliás.' },
  { happy: false, text: 'ele rolou um d20 imaginário e anunciou "crítico". Ninguém sabe do quê.' },
  { happy: false, text: 'ele pediu uma história e dormiu na segunda frase.' },
  { happy: false, text: 'ele te entregou uma meia perdida que ninguém sabe de onde veio.' },
];
export function cuddleReaction(random: () => number) {
  return BEBEHOLDER_REACTIONS[Math.min(BEBEHOLDER_REACTIONS.length - 1, Math.floor(random() * BEBEHOLDER_REACTIONS.length))];
}
