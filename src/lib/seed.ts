import type { Game, MemberEntry } from './types';

export const SEED_ENTRIES: MemberEntry[] = [
  {
    id: 'seed-mira',
    name: 'Mira, a Barda',
    photo: '/portraits/mira.svg',
    createdAt: '2026-09-10T18:00:00.000Z',
    games: [
      game('catalog:botw', 'The Legend of Zelda: Breath of the Wild', ['Nintendo'], 2017),
      game('catalog:stardew', 'Stardew Valley', ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], 2016, 413150),
      game('catalog:bg3', "Baldur's Gate 3", ['PC', 'PlayStation', 'Xbox'], 2023, 1086940),
      game('catalog:hades', 'Hades', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2020, 1145360),
      game('catalog:journey', 'Journey', ['PlayStation', 'PC', 'Mobile'], 2012, 638230),
    ],
  },
  {
    id: 'seed-thorian',
    name: 'Thorian, o Anão',
    photo: '/portraits/thorian.svg',
    createdAt: '2026-09-11T20:15:00.000Z',
    games: [
      game('catalog:elden-ring', 'Elden Ring', ['PC', 'PlayStation', 'Xbox'], 2022, 1245620),
      game('catalog:dark-souls', 'Dark Souls', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2011, 570940),
      game('catalog:skyrim', 'The Elder Scrolls V: Skyrim', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2011, 489830),
      game('catalog:witcher-3', 'The Witcher 3: Wild Hunt', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2015, 292030),
      game('catalog:deep-rock', 'Deep Rock Galactic', ['PC', 'PlayStation', 'Xbox'], 2020, 548430),
    ],
  },
  {
    id: 'seed-lys',
    name: 'Lys, a Ladina',
    photo: '/portraits/lys.svg',
    createdAt: '2026-09-12T22:40:00.000Z',
    games: [
      game('catalog:dishonored-2', 'Dishonored 2', ['PC', 'PlayStation', 'Xbox'], 2016, 403640),
      game('catalog:hollow-knight', 'Hollow Knight', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2017, 367520),
      game('catalog:oot', 'The Legend of Zelda: Ocarina of Time', ['Nintendo'], 1998),
      game('catalog:thief-2', 'Thief II: The Metal Age', ['PC'], 2000, 211600),
      game('catalog:bg3', "Baldur's Gate 3", ['PC', 'PlayStation', 'Xbox'], 2023, 1086940),
    ],
  },
  {
    id: 'seed-nimbus',
    name: 'Padre Nimbus',
    photo: '/portraits/nimbus.svg',
    createdAt: '2026-09-13T16:05:00.000Z',
    games: [
      game('catalog:outer-wilds', 'Outer Wilds', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2019, 753640),
      game('catalog:journey', 'Journey', ['PlayStation', 'PC', 'Mobile'], 2012, 638230),
      game('catalog:rdr2', 'Red Dead Redemption 2', ['PC', 'PlayStation', 'Xbox'], 2018, 1174180),
      game('catalog:tlou', 'The Last of Us', ['PlayStation', 'PC'], 2013, 1888930),
      game('catalog:celeste', 'Celeste', ['PC', 'PlayStation', 'Xbox', 'Nintendo'], 2018, 504230),
    ],
  },
];

function game(
  id: string,
  name: string,
  platforms: Game['platforms'],
  year: number,
  steamId?: number,
): Game {
  return {
    id,
    name,
    platforms,
    year,
    steamId,
    image: steamId ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamId}/header.jpg` : null,
    source: 'catalog',
  };
}
