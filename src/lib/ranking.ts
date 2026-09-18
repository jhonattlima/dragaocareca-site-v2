import type { MemberEntry, RankedGame } from './types';
import { gameKey } from './platforms';

export function rankGames(entries: MemberEntry[]): RankedGame[] {
  const map = new Map<string, RankedGame>();

  for (const entry of entries) {
    entry.games.forEach((game, index) => {
      const key = gameKey(game.name);
      const voter = {
        id: entry.id,
        name: entry.name,
        photo: entry.photo,
        position: index + 1,
      };
      const current = map.get(key);
      if (current) {
        current.mentions += 1;
        current.score += 5 - index;
        current.voters.push(voter);
        if (!current.game.image && game.image) current.game = game;
        return;
      }
      map.set(key, {
        game,
        mentions: 1,
        score: 5 - index,
        voters: [voter],
      });
    });
  }

  return [...map.values()].sort((a, b) => b.mentions - a.mentions || b.score - a.score || a.game.name.localeCompare(b.game.name, 'pt-BR'));
}
