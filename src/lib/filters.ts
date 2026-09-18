import { gameKey } from './platforms';
import type { MemberEntry, Platform } from './types';

export function filterEntries(
  entries: MemberEntry[],
  query: string,
  platform: Platform | 'all',
  selectedGame: string | null,
): MemberEntry[] {
  const needle = query.trim().toLowerCase();

  return entries.filter((entry) => {
    const nameHit = entry.name.toLowerCase().includes(needle);
    const gameHit = entry.games.some((game) => {
      const inName = game.name.toLowerCase().includes(needle);
      const inPlatform = game.platforms.some((item) => item.toLowerCase().includes(needle));
      return inName || inPlatform;
    });
    const queryHit = needle.length === 0 || nameHit || gameHit;
    const platformHit =
      platform === 'all' || entry.games.some((game) => game.platforms.includes(platform));
    const selectedHit = !selectedGame || entry.games.some((game) => gameKey(game.name) === selectedGame);
    return queryHit && platformHit && selectedHit;
  });
}
