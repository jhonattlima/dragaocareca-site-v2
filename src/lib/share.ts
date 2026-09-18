import type { MemberEntry } from './types';

export function sharePath(id: string): string {
  return `/t/${id}`;
}

export function shareUrl(id: string, origin: string): string {
  return new URL(sharePath(id), origin).href;
}

export function shareText(entry: MemberEntry): string {
  const lines = entry.games.map((game, index) => `${index + 1}. ${game.name}`);
  return `Top 5 de ${entry.name} — Guilda do Dragão Careca\n${lines.join('\n')}`;
}

export function shareCaption(entry: MemberEntry, origin: string): string {
  return `${shareText(entry)}\n${shareUrl(entry.id, origin)}`;
}

export function whatsappShareHref(entry: MemberEntry, origin: string): string {
  return `https://wa.me/?text=${encodeURIComponent(shareCaption(entry, origin))}`;
}

export function telegramShareHref(entry: MemberEntry, origin: string): string {
  return `https://t.me/share/url?url=${encodeURIComponent(shareUrl(entry.id, origin))}&text=${encodeURIComponent(shareText(entry))}`;
}

export function coverSrc(image?: string | null): string | null {
  if (!image) return null;
  if (image.startsWith('data:') || image.startsWith('/')) return image;
  if (image.startsWith('https://')) return `/api/cover?u=${encodeURIComponent(image)}`;
  return null;
}

export function pngFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return `top5-${slug || 'guilda'}.png`;
}
