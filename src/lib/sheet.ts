import { validAbilities, type Ability, type Profile } from '../portal/domain';

// The Guild's own system (Sistema.pdf): one attribute from 2 (mind) to 5 (body).
export const ATTRIBUTES = [
  { value: 2, label: 'Mente afiada' },
  { value: 3, label: 'Mais mente' },
  { value: 4, label: 'Mais físico' },
  { value: 5, label: 'Força bruta' },
] as const;
export const vitals = (attribute: number) => ({ life: (attribute - 1) * 5, mana: (6 - attribute) * 5 });
export const attributeOf = (profile: Pick<Profile, 'attribute'>) => (profile.attribute && profile.attribute >= 2 && profile.attribute <= 5 ? profile.attribute : 3);

export const ALIGNMENTS = [
  { key: 'leal-bom', name: 'Leal e Bom', line: 'Devolve o troco que veio a mais.' },
  { key: 'neutro-bom', name: 'Neutro e Bom', line: 'Ajuda, desde que não tenha fila.' },
  { key: 'caotico-bom', name: 'Caótico e Bom', line: 'Salva o dia e quebra a mesa.' },
  { key: 'leal-neutro', name: 'Leal e Neutro', line: 'Leu o manual do jogo inteiro.' },
  { key: 'neutro', name: 'Neutro', line: 'Só veio pelo hidromel.' },
  { key: 'caotico-neutro', name: 'Caótico e Neutro', line: 'Rola o dado e vê no que dá.' },
  { key: 'leal-mau', name: 'Leal e Mau', line: 'Cobra juros com contrato assinado.' },
  { key: 'neutro-mau', name: 'Neutro e Mau', line: 'Come o último pão de queijo.' },
  { key: 'caotico-mau', name: 'Caótico e Mau', line: 'Dá spoiler do filme do Filmão.' },
] as const;
export const alignmentOf = (key?: string) => ALIGNMENTS.find(item => item.key === key) ?? null;

export const SPECIES = ['Humano', 'Elfo', 'Anão', 'Halfling', 'Gnomo', 'Meio-elfo', 'Meio-orc', 'Orc', 'Draconato', 'Tiefling', 'Aasimar', 'Goblin', 'Tabaxi', 'Androide', 'Fantasma'];
export const CLASSES = ['Bárbaro', 'Bardo', 'Bruxo', 'Clérigo', 'Druida', 'Feiticeiro', 'Guerreiro', 'Ladino', 'Mago', 'Monge', 'Paladino', 'Patrulheiro', 'Artífice', 'Inventor de portais', 'Taverneiro'];

export const ABILITY_KINDS = [
  { kind: 'especie', title: 'Da espécie', hint: 'Algo que todo mundo da sua espécie sabe fazer.' },
  { kind: 'classe', title: 'Da classe', hint: 'O truque que define o seu ofício.' },
  { kind: 'especial', title: 'Especial', hint: 'O que só você faz. Toda especial tem um preço.' },
] as const;
export const FOCUS = { fisico: 'Físico', mental: 'Mental' } as const;
export const abilitiesOf = (profile: Pick<Profile, 'abilities'>): Ability[] => validAbilities(profile.abilities) ?? [];

export function levelTitle(level: number) {
  if (level <= 0) return 'Iniciante';
  if (level < 5) return 'Aventureiro';
  if (level < 11) return 'Veterano';
  if (level < 17) return 'Herói';
  return 'Lenda';
}

// Line-art crests used when a member has no portrait (viewBox 0 0 100 110).
export const EMBLEMS = [
  { key: 'arcano', name: 'Arcano', tint: '#c9b8e6', path: '<path d="M50 13 81 78H19L50 13Z"/><path d="M50 27v33M37 56h26M28 78v9h44v-9"/><path d="m50 38-7 11 7 10 7-10-7-11Z"/>' },
  { key: 'guardiao', name: 'Guardião', tint: '#e6cf9a', path: '<path d="M50 12 80 24v27c0 19-14 29-30 38-16-9-30-19-30-38V24L50 12Z"/><path d="M50 27v45M33 45h34M44 72h12"/>' },
  { key: 'trovador', name: 'Trovador', tint: '#f0b9a0', path: '<path d="M33 18v36c-12 1-20 9-20 20s11 16 21 11c8-4 13-14 13-24V29l30-7v29c-12 0-21 7-21 18s12 16 22 11c8-4 13-14 13-25V10L33 18Z"/>' },
  { key: 'silvestre', name: 'Silvestre', tint: '#b9d39a', path: '<path d="M80 17C41 10 19 28 19 54c0 16 14 29 28 28 27-2 36-33 33-65Z"/><path d="M22 88 65 37M44 62l-8-17M54 50l15 2M32 74l17 1"/>' },
  { key: 'sombra', name: 'Sombra', tint: '#a9b0cf', path: '<path d="M50 11C22 30 17 55 18 82h64c1-27-4-52-32-71Z"/><path d="M30 70c1-19 6-33 20-44 14 11 19 25 20 44"/><path d="M36 59h9M55 59h9M44 76h12"/>' },
  { key: 'engenho', name: 'Engenho', tint: '#d9c19a', path: '<path d="m43 12-3 13-10 5-12-3-7 13 10 9v12l-10 9 7 13 13-3 9 5 3 13h15l3-13 10-5 12 3 7-13-10-9V49l10-9-7-13-13 3-9-5-3-13H43Z"/><circle cx="50" cy="55" r="16"/><path d="M50 45v20M40 55h20"/>' },
] as const;
export const emblemOf = (key?: string) => EMBLEMS.find(item => item.key === key) ?? EMBLEMS[0];
