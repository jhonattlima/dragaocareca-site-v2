import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Move } from '../../taverna/shared/movement.ts';

// A faint thumbstick in the bottom-left corner: drag from it to walk, push it to the rim to run. It
// stays barely visible until touched. Pushed between two ways it walks diagonally, facing the stronger.
const RADIUS = 56, DEAD = 14, RUN = 0.85;
export default function Joystick({ onStick }: { onStick(move: Move | null, run: boolean): void }) {
  const base = useRef<HTMLDivElement>(null), held = useRef<number | null>(null), last = useRef('');
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
  const report = (move: Move | null, run: boolean) => { const key = `${move?.dir}:${move?.side}:${run}`; if (key !== last.current) { last.current = key; onStick(move, run); } };
  const move = (event: ReactPointerEvent) => {
    if (held.current !== event.pointerId || !base.current) return;
    const box = base.current.getBoundingClientRect();
    let x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2;
    const length = Math.hypot(x, y);
    if (length > RADIUS) { x *= RADIUS / length; y *= RADIUS / length; }
    setKnob({ x, y });
    if (length < DEAD) return report(null, false);
    const across = x > 0 ? 'right' : 'left', upDown = y > 0 ? 'down' : 'up';
    // Within 22.5° of an axis it walks straight.
    const straight = Math.min(Math.abs(x), Math.abs(y)) < Math.max(Math.abs(x), Math.abs(y)) * Math.tan(Math.PI / 8);
    const move: Move = Math.abs(x) > Math.abs(y) ? { dir: across, side: straight ? null : upDown } : { dir: upDown, side: straight ? null : across };
    report(move, length / RADIUS >= RUN);
  };
  const end = (event: ReactPointerEvent) => {
    if (held.current !== event.pointerId) return;
    held.current = null; setKnob(null); report(null, false);
  };
  return (
    <div ref={base} className={`taverna-stick${knob ? ' is-held' : ''}`} aria-hidden="true"
      onPointerDown={event => { event.preventDefault(); event.stopPropagation(); held.current = event.pointerId; event.currentTarget.setPointerCapture(event.pointerId); move(event); }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <span style={knob ? { transform: `translate(${knob.x}px, ${knob.y}px)` } : undefined} />
    </div>
  );
}
