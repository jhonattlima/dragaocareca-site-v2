import { pngFilename } from './share';

export const INSTAGRAM_FEED = { width: 1080, height: 1350 } as const;

export async function posterToPng(node: HTMLElement): Promise<string> {
  const { toPng } = await import('html-to-image');
  return toPng(node, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#f7edd6',
    skipFonts: false,
  });
}

function decodePng(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('png'));
    image.src = dataUrl;
  });
}

export async function padPngToRatio(
  dataUrl: string,
  width: number,
  height: number,
  fill = '#000000',
): Promise<string> {
  const image = await decodePng(dataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const drawW = image.naturalWidth * scale;
  const drawH = image.naturalHeight * scale;
  ctx.drawImage(image, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
  return canvas.toDataURL('image/png');
}

export async function posterToInstagramPng(node: HTMLElement): Promise<string> {
  const png = await posterToPng(node);
  return padPngToRatio(png, INSTAGRAM_FEED.width, INSTAGRAM_FEED.height);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, body] = dataUrl.split(',');
  const mime = header.match(/data:(.*?);/)?.[1] || 'image/png';
  const bytes = Uint8Array.from(atob(body), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: mime });
}

export function dataUrlToFile(dataUrl: string, name: string): File {
  const blob = dataUrlToBlob(dataUrl);
  return new File([blob], name, { type: blob.type });
}

export async function copyPngDataUrl(dataUrl: string): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('clipboard');
  }
  const blob = dataUrlToBlob(dataUrl);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export function downloadDataUrl(dataUrl: string, name: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
}

export function fileNameFor(name: string, variant?: string) {
  return pngFilename(name, variant);
}
