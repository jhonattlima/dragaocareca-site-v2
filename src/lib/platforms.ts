import type { Platform } from './types';

const MAP: Record<string, Platform> = {
  pc: 'PC',
  windows: 'PC',
  linux: 'PC',
  macos: 'PC',
  mac: 'PC',
  'apple macintosh': 'PC',
  playstation: 'PlayStation',
  'playstation 1': 'PlayStation',
  'playstation 2': 'PlayStation',
  'playstation 3': 'PlayStation',
  'playstation 4': 'PlayStation',
  'playstation 5': 'PlayStation',
  psp: 'PlayStation',
  'ps vita': 'PlayStation',
  xbox: 'Xbox',
  'xbox 360': 'Xbox',
  'xbox one': 'Xbox',
  'xbox series s/x': 'Xbox',
  'xbox series x': 'Xbox',
  nintendo: 'Nintendo',
  nes: 'Nintendo',
  snes: 'Nintendo',
  'nintendo 64': 'Nintendo',
  gamecube: 'Nintendo',
  wii: 'Nintendo',
  'wii u': 'Nintendo',
  switch: 'Nintendo',
  'nintendo switch': 'Nintendo',
  'nintendo switch 2': 'Nintendo',
  'game boy': 'Nintendo',
  'game boy color': 'Nintendo',
  'game boy advance': 'Nintendo',
  ds: 'Nintendo',
  'nintendo ds': 'Nintendo',
  'nintendo 3ds': 'Nintendo',
  ios: 'Mobile',
  android: 'Mobile',
  mobile: 'Mobile',
};

export function normalizePlatform(name: string): Platform {
  return MAP[name.trim().toLowerCase()] ?? 'Outros';
}

export function uniquePlatforms(list: string[]): Platform[] {
  const seen = new Set<Platform>();
  for (const item of list) {
    seen.add(normalizePlatform(item));
  }
  return [...seen];
}

export function steamHeader(steamId: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${steamId}/header.jpg`;
}

export function gameKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
