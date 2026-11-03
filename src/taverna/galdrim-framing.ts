// Remaining gesture-specific adjustments. Walking and idle are aligned in the atlas.
type Framing = readonly [width: number, height: number, offsetX: number];
const neutral: Framing = [1, 1, 0];
const poses: ReadonlyMap<string, Framing> = new Map([
  ['costas-beber-1', [1, 1.09, 0]],
  ['costas-beber-2', [1, 1.09, 0]],
  ['costas-beber-3', [1, 1.09, -5]],
  ['direita-dano-1', [1, .92, 0]],
]);

export function galdrimFraming(sheet: string, frame: string): Framing {
  if (sheet !== 'galdrim-r18') return neutral;
  if (!frame.startsWith('esquerda-')) return poses.get(frame) ?? neutral;
  const right = poses.get(frame.replace('esquerda-', 'direita-'));
  return right ? [right[0], right[1], -right[2]] : neutral;
}
