// The supporter medals, one per milestone of months of support. Shared by the Guild app and the public
// site's Guild page; the images are in compartilhado/public/guild/medals.
export const MEDAL_STEPS = [1, 2, 3, 4, 7, 12, 18, 24, 36, 48, 60, 72, 84, 102, 120] as const;
export const medalSteps = (_months: number) => [...MEDAL_STEPS];
export const MEDAL_CATALOG = [
  { months: 1, name: 'Ovo de Bronze', phase: 'Bronze', image: '/guild/medals/01-ovo-bronze.png' },
  { months: 2, name: 'Dragão Filhote de Bronze', phase: 'Bronze', image: '/guild/medals/02-dragao-filhote-bronze.png' },
  { months: 3, name: 'Dragão Ancião de Bronze', phase: 'Bronze', image: '/guild/medals/03-dragao-anciao-bronze.png' },
  { months: 4, name: 'Ovo de Prata', phase: 'Prata', image: '/guild/medals/04-ovo-prata.png' },
  { months: 7, name: 'Dragão Filhote de Prata', phase: 'Prata', image: '/guild/medals/05-dragao-filhote-prata.png' },
  { months: 12, name: 'Dragão Ancião de Prata', phase: 'Prata', image: '/guild/medals/06-dragao-anciao-prata.png' },
  { months: 18, name: 'Ovo de Ouro', phase: 'Ouro', image: '/guild/medals/07-ovo-ouro.png' },
  { months: 24, name: 'Dragão Filhote de Ouro', phase: 'Ouro', image: '/guild/medals/08-dragao-filhote-ouro.png' },
  { months: 36, name: 'Dragão Ancião de Ouro', phase: 'Ouro', image: '/guild/medals/09-dragao-anciao-ouro.png' },
  { months: 48, name: 'Ovo de Diamante', phase: 'Diamante', image: '/guild/medals/10-ovo-diamante.png' },
  { months: 60, name: 'Dragão Filhote de Diamante', phase: 'Diamante', image: '/guild/medals/11-dragao-filhote-diamante.png' },
  { months: 72, name: 'Dragão Ancião de Diamante', phase: 'Diamante', image: '/guild/medals/12-dragao-anciao-diamante.png' },
  { months: 84, name: 'Ovo Místico', phase: 'Mística', image: '/guild/medals/13-ovo-mistico.png' },
  { months: 102, name: 'Dragão Filhote Místico', phase: 'Mística', image: '/guild/medals/14-dragao-filhote-mistico.png' },
  { months: 120, name: 'Dragão Ancião Místico', phase: 'Mística', image: '/guild/medals/15-dragao-anciao-mistico.png' },
] as const;
export const currentMedalStep = (months: number) => [...MEDAL_STEPS].reverse().find(step => step <= Math.floor(Math.max(0, months))) ?? null;
export const medalOf = (months: number) => MEDAL_CATALOG.find(item => item.months === months) ?? null;
export function durationLabel(months: number) {
  const years = Math.floor(months / 12), rest = months % 12;
  return [years ? `${years} ${years === 1 ? 'ano' : 'anos'}` : '', rest || !years ? `${rest} ${rest === 1 ? 'mês' : 'meses'}` : ''].filter(Boolean).join(' e ');
}
export function medalName(months: number) {
  return medalOf(months)?.name ?? 'Dragão Ancião Místico';
}
