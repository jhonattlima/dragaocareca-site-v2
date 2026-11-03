// The ice-orb poses were drawn separately. Match their body to the idle reference
// around the same feet anchor, without scaling the name, shadow or movement.
type Framing = readonly [width: number, height: number, offsetX: number];
const neutral: Framing = [1, 1, 0];
const poses: ReadonlyMap<string, Framing> = new Map([
  ['frente-andar-1', [1.08, 1, 9]],
  ['frente-andar-2', [1.12, 1, 7]],
  ['frente-andar-3', [1.09, 1, 7]],
  ['frente-andar-4', [1.12, 1, 7]],
  ['direita-andar-1', [1, 1.06, -6]],
  ['direita-andar-2', [1, 1.06, -2]],
  ['direita-andar-3', [1, 1.06, -5]],
  ['direita-andar-4', [1, 1.05, -6]],
  ['costas-andar-1', [1.04, 1.08, -12]],
  ['costas-andar-2', [1.04, 1.08, -11]],
  ['costas-andar-3', [1.04, 1.08, -13]],
  ['costas-andar-4', [1.04, 1.08, -10]],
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
