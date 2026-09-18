import type { Game, Platform } from './types';
import { steamHeader } from './platforms';

type CatalogRecord = {
  id: string;
  name: string;
  year: number;
  platforms: Platform[];
  steamId?: number;
  genres: string[];
  aliases?: string[];
};

const RAW: CatalogRecord[] = [
  { id: 'elden-ring', name: 'Elden Ring', year: 2022, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 1245620, genres: ['RPG', 'Ação'], aliases: ['elden'] },
  { id: 'witcher-3', name: 'The Witcher 3: Wild Hunt', year: 2015, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 292030, genres: ['RPG'], aliases: ['witcher', 'geralt'] },
  { id: 'rdr2', name: 'Red Dead Redemption 2', year: 2018, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 1174180, genres: ['Ação', 'Aventura'], aliases: ['rdr 2', 'red dead'] },
  { id: 'bg3', name: "Baldur's Gate 3", year: 2023, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 1086940, genres: ['RPG'], aliases: ['baldurs', 'baldur'] },
  { id: 'botw', name: 'The Legend of Zelda: Breath of the Wild', year: 2017, platforms: ['Nintendo'], genres: ['Aventura'], aliases: ['botw', 'zelda botw', 'breath of the wild'] },
  { id: 'totk', name: 'The Legend of Zelda: Tears of the Kingdom', year: 2023, platforms: ['Nintendo'], genres: ['Aventura'], aliases: ['totk', 'zelda totk'] },
  { id: 'oot', name: 'The Legend of Zelda: Ocarina of Time', year: 1998, platforms: ['Nintendo'], genres: ['Aventura'], aliases: ['ocarina', 'zelda oot'] },
  { id: 'majora', name: "The Legend of Zelda: Majora's Mask", year: 2000, platforms: ['Nintendo'], genres: ['Aventura'], aliases: ['majora'] },
  { id: 'alttp', name: 'The Legend of Zelda: A Link to the Past', year: 1991, platforms: ['Nintendo'], genres: ['Aventura'] },
  { id: 'wind-waker', name: 'The Legend of Zelda: The Wind Waker', year: 2002, platforms: ['Nintendo'], genres: ['Aventura'] },
  { id: 'mario-odyssey', name: 'Super Mario Odyssey', year: 2017, platforms: ['Nintendo'], genres: ['Plataforma'] },
  { id: 'mario-64', name: 'Super Mario 64', year: 1996, platforms: ['Nintendo'], genres: ['Plataforma'] },
  { id: 'mario-galaxy', name: 'Super Mario Galaxy', year: 2007, platforms: ['Nintendo'], genres: ['Plataforma'] },
  { id: 'mario-wonder', name: 'Super Mario Bros. Wonder', year: 2023, platforms: ['Nintendo'], genres: ['Plataforma'] },
  { id: 'mario-world', name: 'Super Mario World', year: 1990, platforms: ['Nintendo'], genres: ['Plataforma'] },
  { id: 'mk8', name: 'Mario Kart 8 Deluxe', year: 2017, platforms: ['Nintendo'], genres: ['Corrida'] },
  { id: 'smash-ultimate', name: 'Super Smash Bros. Ultimate', year: 2018, platforms: ['Nintendo'], genres: ['Luta'] },
  { id: 'pokemon-red', name: 'Pokémon Red/Blue', year: 1996, platforms: ['Nintendo'], genres: ['RPG'], aliases: ['pokemon', 'pokémon'] },
  { id: 'pokemon-emerald', name: 'Pokémon Emerald', year: 2004, platforms: ['Nintendo'], genres: ['RPG'] },
  { id: 'acnh', name: 'Animal Crossing: New Horizons', year: 2020, platforms: ['Nintendo'], genres: ['Simulação'] },
  { id: 'metroid-dread', name: 'Metroid Dread', year: 2021, platforms: ['Nintendo'], genres: ['Ação'] },
  { id: 'super-metroid', name: 'Super Metroid', year: 1994, platforms: ['Nintendo'], genres: ['Ação'] },
  { id: 'chrono-trigger', name: 'Chrono Trigger', year: 1995, platforms: ['Nintendo', 'PC', 'PlayStation'], steamId: 613830, genres: ['RPG'] },
  { id: 'ff7', name: 'Final Fantasy VII', year: 1997, platforms: ['PlayStation', 'PC', 'Nintendo'], steamId: 39140, genres: ['RPG'] },
  { id: 'ff7r', name: 'Final Fantasy VII Remake', year: 2020, platforms: ['PlayStation', 'PC'], steamId: 1462040, genres: ['RPG'] },
  { id: 'ff10', name: 'Final Fantasy X', year: 2001, platforms: ['PlayStation', 'PC', 'Nintendo'], steamId: 232770, genres: ['RPG'] },
  { id: 'ff14', name: 'Final Fantasy XIV', year: 2013, platforms: ['PC', 'PlayStation'], steamId: 39210, genres: ['MMORPG'] },
  { id: 'persona-5', name: 'Persona 5 Royal', year: 2019, platforms: ['PlayStation', 'PC', 'Xbox', 'Nintendo'], steamId: 1687950, genres: ['RPG'], aliases: ['p5r', 'persona'] },
  { id: 'skyrim', name: 'The Elder Scrolls V: Skyrim', year: 2011, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 489830, genres: ['RPG'], aliases: ['skyrim'] },
  { id: 'morrowind', name: 'The Elder Scrolls III: Morrowind', year: 2002, platforms: ['PC', 'Xbox'], steamId: 22320, genres: ['RPG'] },
  { id: 'gow2018', name: 'God of War', year: 2018, platforms: ['PlayStation', 'PC'], steamId: 1593500, genres: ['Ação'] },
  { id: 'gow-ragnarok', name: 'God of War Ragnarök', year: 2022, platforms: ['PlayStation', 'PC'], steamId: 2322010, genres: ['Ação'] },
  { id: 'tlou', name: 'The Last of Us', year: 2013, platforms: ['PlayStation', 'PC'], steamId: 1888930, genres: ['Ação'], aliases: ['tlou'] },
  { id: 'tlou2', name: 'The Last of Us Part II', year: 2020, platforms: ['PlayStation', 'PC'], steamId: 2531310, genres: ['Ação'] },
  { id: 'bloodborne', name: 'Bloodborne', year: 2015, platforms: ['PlayStation'], genres: ['RPG', 'Ação'] },
  { id: 'dark-souls', name: 'Dark Souls', year: 2011, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 570940, genres: ['RPG'] },
  { id: 'dark-souls-3', name: 'Dark Souls III', year: 2016, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 374320, genres: ['RPG'] },
  { id: 'sekiro', name: 'Sekiro: Shadows Die Twice', year: 2019, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 814380, genres: ['Ação'] },
  { id: 'hades', name: 'Hades', year: 2020, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 1145360, genres: ['Roguelike'] },
  { id: 'hades-2', name: 'Hades II', year: 2024, platforms: ['PC', 'Nintendo'], steamId: 1145350, genres: ['Roguelike'] },
  { id: 'hollow-knight', name: 'Hollow Knight', year: 2017, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 367520, genres: ['Metroidvania'] },
  { id: 'silksong', name: 'Hollow Knight: Silksong', year: 2025, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 1030300, genres: ['Metroidvania'] },
  { id: 'celeste', name: 'Celeste', year: 2018, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 504230, genres: ['Plataforma'] },
  { id: 'stardew', name: 'Stardew Valley', year: 2016, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], steamId: 413150, genres: ['Simulação'] },
  { id: 'minecraft', name: 'Minecraft', year: 2011, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], genres: ['Sandbox'], aliases: ['mc'] },
  { id: 'terraria', name: 'Terraria', year: 2011, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], steamId: 105600, genres: ['Sandbox'] },
  { id: 'portal-2', name: 'Portal 2', year: 2011, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 620, genres: ['Puzzle'] },
  { id: 'half-life-2', name: 'Half-Life 2', year: 2004, platforms: ['PC'], steamId: 220, genres: ['FPS'] },
  { id: 'half-life', name: 'Half-Life', year: 1998, platforms: ['PC'], steamId: 70, genres: ['FPS'] },
  { id: 'cs2', name: 'Counter-Strike 2', year: 2023, platforms: ['PC'], steamId: 730, genres: ['FPS'], aliases: ['cs', 'csgo', 'counter strike'] },
  { id: 'dota-2', name: 'Dota 2', year: 2013, platforms: ['PC'], steamId: 570, genres: ['MOBA'] },
  { id: 'lol', name: 'League of Legends', year: 2009, platforms: ['PC'], genres: ['MOBA'], aliases: ['lol'] },
  { id: 'valorant', name: 'Valorant', year: 2020, platforms: ['PC'], genres: ['FPS'] },
  { id: 'wow', name: 'World of Warcraft', year: 2004, platforms: ['PC'], genres: ['MMORPG'], aliases: ['wow'] },
  { id: 'gta5', name: 'Grand Theft Auto V', year: 2013, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 271590, genres: ['Ação'], aliases: ['gta v', 'gta 5'] },
  { id: 'gta-sa', name: 'Grand Theft Auto: San Andreas', year: 2004, platforms: ['PC', 'PlayStation', 'Xbox', 'Mobile'], steamId: 12120, genres: ['Ação'], aliases: ['gta sa', 'san andreas'] },
  { id: 'gta-vc', name: 'Grand Theft Auto: Vice City', year: 2002, platforms: ['PC', 'PlayStation', 'Mobile'], steamId: 12110, genres: ['Ação'] },
  { id: 'cyberpunk', name: 'Cyberpunk 2077', year: 2020, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 1091500, genres: ['RPG'] },
  { id: 'disco', name: 'Disco Elysium', year: 2019, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 632470, genres: ['RPG'] },
  { id: 'outer-wilds', name: 'Outer Wilds', year: 2019, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 753640, genres: ['Aventura'] },
  { id: 'nier', name: 'NieR: Automata', year: 2017, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 524220, genres: ['Ação'] },
  { id: 'expedition-33', name: 'Clair Obscur: Expedition 33', year: 2025, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 1903340, genres: ['RPG'], aliases: ['expedition 33', 'clair obscur'] },
  { id: 'wukong', name: 'Black Myth: Wukong', year: 2024, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 2358720, genres: ['Ação'] },
  { id: 'helldivers-2', name: 'Helldivers 2', year: 2024, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 553850, genres: ['Ação'] },
  { id: 're4', name: 'Resident Evil 4', year: 2023, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 2050650, genres: ['Survival'], aliases: ['resident evil 4 remake'] },
  { id: 're2', name: 'Resident Evil 2', year: 2019, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 883710, genres: ['Survival'] },
  { id: 'silent-hill-2', name: 'Silent Hill 2', year: 2024, platforms: ['PC', 'PlayStation'], steamId: 2124490, genres: ['Terror'] },
  { id: 'bioshock', name: 'BioShock', year: 2007, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 7670, genres: ['FPS'] },
  { id: 'doom-eternal', name: 'DOOM Eternal', year: 2020, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 782330, genres: ['FPS'] },
  { id: 'doom-2016', name: 'DOOM', year: 2016, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 379720, genres: ['FPS'] },
  { id: 'mass-effect-2', name: 'Mass Effect 2', year: 2010, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 24980, genres: ['RPG'] },
  { id: 'kotor', name: 'Star Wars: Knights of the Old Republic', year: 2003, platforms: ['PC', 'Xbox', 'Nintendo', 'Mobile'], steamId: 32370, genres: ['RPG'], aliases: ['kotor'] },
  { id: 'fnv', name: 'Fallout: New Vegas', year: 2010, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 22380, genres: ['RPG'], aliases: ['new vegas', 'fnv'] },
  { id: 'undertale', name: 'Undertale', year: 2015, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 391540, genres: ['RPG'] },
  { id: 'journey', name: 'Journey', year: 2012, platforms: ['PlayStation', 'PC', 'Mobile'], steamId: 638230, genres: ['Aventura'] },
  { id: 'shadow-colossus', name: 'Shadow of the Colossus', year: 2005, platforms: ['PlayStation'], genres: ['Aventura'] },
  { id: 'mgs3', name: 'Metal Gear Solid 3: Snake Eater', year: 2004, platforms: ['PlayStation', 'PC'], steamId: 2131630, genres: ['Stealth'] },
  { id: 'mgs', name: 'Metal Gear Solid', year: 1998, platforms: ['PlayStation'], genres: ['Stealth'] },
  { id: 'sotn', name: 'Castlevania: Symphony of the Night', year: 1997, platforms: ['PlayStation', 'Xbox'], genres: ['Metroidvania'] },
  { id: 'street-fighter-3', name: 'Street Fighter III: 3rd Strike', year: 1999, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 13602, genres: ['Luta'] },
  { id: 'sf6', name: 'Street Fighter 6', year: 2023, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 1364780, genres: ['Luta'] },
  { id: 'tekken-3', name: 'Tekken 3', year: 1997, platforms: ['PlayStation'], genres: ['Luta'] },
  { id: 'smash-melee', name: 'Super Smash Bros. Melee', year: 2001, platforms: ['Nintendo'], genres: ['Luta'] },
  { id: 'aoe2', name: 'Age of Empires II: Definitive Edition', year: 2019, platforms: ['PC', 'Xbox'], steamId: 813780, genres: ['Estratégia'], aliases: ['age of empires', 'aoe'] },
  { id: 'civ6', name: 'Sid Meier’s Civilization VI', year: 2016, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], steamId: 289070, genres: ['Estratégia'] },
  { id: 'starcraft', name: 'StarCraft', year: 1998, platforms: ['PC'], genres: ['Estratégia'] },
  { id: 'warcraft-3', name: 'Warcraft III', year: 2002, platforms: ['PC'], genres: ['Estratégia'] },
  { id: 'diablo-2', name: 'Diablo II', year: 2000, platforms: ['PC'], genres: ['ARPG'] },
  { id: 'path-of-exile', name: 'Path of Exile', year: 2013, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 238960, genres: ['ARPG'] },
  { id: 'monster-hunter-world', name: 'Monster Hunter: World', year: 2018, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 582010, genres: ['Ação'] },
  { id: 'yakuza-0', name: 'Yakuza 0', year: 2015, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 638970, genres: ['Ação'] },
  { id: 'it-takes-two', name: 'It Takes Two', year: 2021, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 1426210, genres: ['Co-op'] },
  { id: 'cuphead', name: 'Cuphead', year: 2017, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 268910, genres: ['Plataforma'] },
  { id: 'dead-cells', name: 'Dead Cells', year: 2018, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], steamId: 588650, genres: ['Roguelike'] },
  { id: 'slay-the-spire', name: 'Slay the Spire', year: 2019, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], steamId: 646570, genres: ['Cards'] },
  { id: 'factorio', name: 'Factorio', year: 2020, platforms: ['PC'], steamId: 427520, genres: ['Simulação'] },
  { id: 'rimworld', name: 'RimWorld', year: 2018, platforms: ['PC'], steamId: 294100, genres: ['Simulação'] },
  { id: 'valheim', name: 'Valheim', year: 2021, platforms: ['PC', 'Xbox'], steamId: 892970, genres: ['Survival'] },
  { id: 'subnautica', name: 'Subnautica', year: 2018, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 264710, genres: ['Survival'] },
  { id: 'tetris', name: 'Tetris', year: 1984, platforms: ['Nintendo', 'Mobile', 'PC'], genres: ['Puzzle'] },
  { id: 'pac-man', name: 'PAC-MAN', year: 1980, platforms: ['Outros', 'PC', 'Mobile'], genres: ['Arcade'] },
  { id: 'wii-sports', name: 'Wii Sports', year: 2006, platforms: ['Nintendo'], genres: ['Esporte'] },
  { id: 'goldeneye', name: 'GoldenEye 007', year: 1997, platforms: ['Nintendo'], genres: ['FPS'] },
  { id: 'halo', name: 'Halo: Combat Evolved', year: 2001, platforms: ['Xbox', 'PC'], steamId: 1062099, genres: ['FPS'] },
  { id: 'forza-5', name: 'Forza Horizon 5', year: 2021, platforms: ['Xbox', 'PC'], steamId: 1551360, genres: ['Corrida'] },
  { id: 'gran-turismo', name: 'Gran Turismo 3: A-Spec', year: 2001, platforms: ['PlayStation'], genres: ['Corrida'] },
  { id: 'nfs-mw', name: 'Need for Speed: Most Wanted', year: 2005, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], genres: ['Corrida'] },
  { id: 'pes', name: 'Pro Evolution Soccer 6', year: 2006, platforms: ['PC', 'PlayStation', 'Xbox'], genres: ['Esporte'], aliases: ['pes', 'winning eleven'] },
  { id: 'fifa', name: 'FIFA 07', year: 2006, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], genres: ['Esporte'] },
  { id: 'rocket-league', name: 'Rocket League', year: 2015, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 252950, genres: ['Esporte'] },
  { id: 'among-us', name: 'Among Us', year: 2018, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], steamId: 945360, genres: ['Party'] },
  { id: 'fortnite', name: 'Fortnite', year: 2017, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo', 'Mobile'], genres: ['Battle Royale'] },
  { id: 'free-fire', name: 'Free Fire', year: 2017, platforms: ['Mobile'], genres: ['Battle Royale'] },
  { id: 'genshin', name: 'Genshin Impact', year: 2020, platforms: ['PC', 'PlayStation', 'Mobile'], genres: ['RPG'] },
  { id: 'phasmophobia', name: 'Phasmophobia', year: 2020, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 739630, genres: ['Terror'] },
  { id: 'lethal-company', name: 'Lethal Company', year: 2023, platforms: ['PC'], steamId: 1966720, genres: ['Terror'] },
  { id: 'palworld', name: 'Palworld', year: 2024, platforms: ['PC', 'Xbox'], steamId: 1623730, genres: ['Survival'] },
  { id: 'astro-bot', name: 'Astro Bot', year: 2024, platforms: ['PlayStation'], genres: ['Plataforma'] },
  { id: 'spiderman', name: 'Marvel’s Spider-Man', year: 2018, platforms: ['PlayStation', 'PC'], steamId: 1817070, genres: ['Ação'] },
  { id: 'ghost-tsushima', name: 'Ghost of Tsushima', year: 2020, platforms: ['PlayStation', 'PC'], steamId: 1672720, genres: ['Ação'] },
  { id: 'horizon', name: 'Horizon Zero Dawn', year: 2017, platforms: ['PlayStation', 'PC'], steamId: 1151640, genres: ['Ação'] },
  { id: 'uncharted-4', name: 'Uncharted 4: A Thief’s End', year: 2016, platforms: ['PlayStation', 'PC'], steamId: 1659420, genres: ['Aventura'] },
  { id: 'dishonored-2', name: 'Dishonored 2', year: 2016, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 403640, genres: ['Stealth'] },
  { id: 'deep-rock', name: 'Deep Rock Galactic', year: 2020, platforms: ['PC', 'PlayStation', 'Xbox'], steamId: 548430, genres: ['Co-op'] },
  { id: 'okami', name: 'Ōkami HD', year: 2017, platforms: ['PC', 'PlayStation', 'Xbox', 'Nintendo'], steamId: 587620, genres: ['Aventura'] },
  { id: 'earthbound', name: 'EarthBound', year: 1994, platforms: ['Nintendo'], genres: ['RPG'] },
  { id: 'paper-mario-ttyd', name: 'Paper Mario: The Thousand-Year Door', year: 2004, platforms: ['Nintendo'], genres: ['RPG'] },
  { id: 'dkc2', name: 'Donkey Kong Country 2', year: 1995, platforms: ['Nintendo'], genres: ['Plataforma'] },
  { id: 'banjo', name: 'Banjo-Kazooie', year: 1998, platforms: ['Nintendo', 'Xbox'], genres: ['Plataforma'] },
  { id: 'sonic-adventure-2', name: 'Sonic Adventure 2', year: 2001, platforms: ['Nintendo', 'PC', 'Xbox'], steamId: 213610, genres: ['Plataforma'] },
  { id: 're4-original', name: 'Resident Evil 4 (2005)', year: 2005, platforms: ['PlayStation', 'PC', 'Nintendo', 'Xbox'], steamId: 254700, genres: ['Survival'] },
  { id: 'silent-hill-2-og', name: 'Silent Hill 2 (2001)', year: 2001, platforms: ['PlayStation'], genres: ['Terror'] },
  { id: 'planescape', name: 'Planescape: Torment', year: 1999, platforms: ['PC'], steamId: 1264100, genres: ['RPG'] },
  { id: 'bg2', name: "Baldur's Gate II", year: 2000, platforms: ['PC'], steamId: 257350, genres: ['RPG'] },
  { id: 'deus-ex', name: 'Deus Ex', year: 2000, platforms: ['PC'], steamId: 6910, genres: ['RPG'] },
  { id: 'thief-2', name: 'Thief II: The Metal Age', year: 2000, platforms: ['PC'], steamId: 211600, genres: ['Stealth'] },
  { id: 'sims-2', name: 'The Sims 2', year: 2004, platforms: ['PC'], steamId: 1232170, genres: ['Simulação'] },
  { id: 'rct2', name: 'RollerCoaster Tycoon 2', year: 2002, platforms: ['PC'], steamId: 285330, genres: ['Simulação'] },
  { id: 'thps2', name: "Tony Hawk's Pro Skater 2", year: 2000, platforms: ['PlayStation', 'PC', 'Nintendo'], genres: ['Esporte'] },
];

function asGame(record: CatalogRecord): Game {
  return {
    id: `catalog:${record.id}`,
    name: record.name,
    year: record.year,
    platforms: record.platforms,
    steamId: record.steamId,
    image: record.steamId ? steamHeader(record.steamId) : null,
    genres: record.genres,
    source: 'catalog',
  };
}

export const CATALOG: Game[] = RAW.map(asGame);

export function searchCatalog(query: string, limit = 12): Game[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return CATALOG.slice(0, limit);

  const scored = RAW.map((record) => {
    const haystacks = [record.name, record.id, ...(record.aliases ?? [])].map((value) =>
      value.toLowerCase(),
    );
    let score = 0;
    for (const hay of haystacks) {
      if (hay === needle) score = Math.max(score, 100);
      else if (hay.startsWith(needle)) score = Math.max(score, 80);
      else if (hay.includes(needle)) score = Math.max(score, 55);
    }
    return { record, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => asGame(item.record));

  return scored;
}
