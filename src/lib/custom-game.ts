import type { Game } from './types';

export function makeCustomGame(name: string): Game {
  const trimmed = name.trim().slice(0, 120);
  const slug = trimmed
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return {
    id: `custom:${slug || 'jogo'}`,
    name: trimmed,
    platforms: ['Outros'],
    year: null,
    image: null,
    source: 'custom',
  };
}
