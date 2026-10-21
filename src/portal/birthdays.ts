// Dates supplied by the Guild on 21/10/2026. Only current members from the
// contemporary roster are included. Birth years were not supplied.
export type Birthday = { name: string; day: number; month: number; aliases?: string[] };
export const BIRTHDAYS: Birthday[] = [
  { name: 'Galdrim', day: 5, month: 1 },
  { name: 'Igor Eduardo', day: 11, month: 1, aliases: ['Nuggets', 'Igor Nugget Sky'] },
  { name: 'Gabriel Floriano', day: 13, month: 1, aliases: ['Donatello'] },
  { name: 'Luiz', day: 16, month: 1 },
  { name: 'May', day: 29, month: 1 },
  { name: 'Eliel', day: 2, month: 2 },
  { name: 'Viktória R Moraes', day: 6, month: 2, aliases: ['Vikt', 'Ória'] },
  { name: 'Marcos Guilherme Cunha', day: 12, month: 2, aliases: ['Marcos Guilherme'] },
  { name: 'Vinícius Matos', day: 19, month: 2, aliases: ['Vinícius', 'Vini Cooper'] },
  { name: 'Tiamat', day: 27, month: 2, aliases: ['Tomate', 'Jhonnat Tiamat'] },
  { name: 'Will N', day: 4, month: 3, aliases: ['Will'] },
  { name: 'Gus Ceragioli', day: 13, month: 3, aliases: ['Gus'] },
  { name: 'Henrique (Shart🦈) Dairiki', day: 21, month: 3, aliases: ['Daikiri', 'Dairiki'] },
  { name: 'Mirian', day: 24, month: 3 },
  { name: 'Lucas', day: 28, month: 3 },
  { name: 'Bron', day: 1, month: 4 },
  { name: 'Troah', day: 23, month: 4 },
  { name: 'Tiago de Souza', day: 13, month: 5 },
  { name: 'Mana Francis', day: 22, month: 5, aliases: ['Cereza', 'Mana Francis Cereza'] },
  { name: 'Ana Flávia', day: 13, month: 6, aliases: ['Annia'] },
  { name: 'Rafael Darini', day: 16, month: 6, aliases: ['Darini', 'Rafael Darini ⚡'] },
  { name: 'Pramex', day: 2, month: 7 },
  { name: 'Kavartu', day: 19, month: 7 },
  { name: 'Rodoy', day: 21, month: 8 },
  { name: 'Diego Rangel', day: 4, month: 9, aliases: ['Ego Ego', 'Diego'] },
  { name: 'Sam', day: 24, month: 9, aliases: ['Samuel'] },
  { name: 'Juliana Santos', day: 27, month: 9, aliases: ['Juliana'] },
  { name: 'Olziro', day: 12, month: 10 },
  { name: 'Leonardo Guilda', day: 18, month: 10, aliases: ['Léo'] },
  { name: 'Frederik Snayder', day: 23, month: 10, aliases: ['Fred'] },
  { name: 'Nyx', day: 25, month: 10, aliases: ['🌙 Nyx 🔥'] },
  { name: 'Zores', day: 26, month: 10 },
  { name: 'FPMilk', day: 27, month: 10, aliases: ['Felipe Milk'] },
  { name: 'Wal Killer', day: 1, month: 11, aliases: ['Wal'] },
  { name: 'Renan', day: 18, month: 12 },
  { name: 'Rodrigo Molina', day: 21, month: 12 },
].sort((a, b) => a.month - b.month || a.day - b.day);

const normalize = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
export const birthdayLabel = ({ day, month }: Birthday) => `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
export function birthdayForProfile(profile: { display_name?: string; character_name?: string }) {
  const names = [profile.display_name, profile.character_name].filter((name): name is string => !!name).map(normalize);
  return BIRTHDAYS.find(person => [person.name, ...(person.aliases ?? [])].some(alias => names.includes(normalize(alias))));
}
