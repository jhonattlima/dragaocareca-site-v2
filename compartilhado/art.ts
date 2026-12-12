// Official artwork from dragaocareca.com, stored optimized in public/site.
export const LANDSCAPE = '/site/landscape-1600.webp';
export const LANDSCAPE_SMALL = '/site/landscape-960.webp';

export function partyArt(key: string) {
  return { src: `/site/party/${key}-480.webp`, srcset: `/site/party/${key}-480.webp 480w, /site/party/${key}-800.webp 800w`, width: 480, height: ['galdrim', 'aurin'].includes(key) ? 720 : 628 };
}

export const ART_WIDTHS = [160, 320, 480, 640, 960, 1600] as const;
