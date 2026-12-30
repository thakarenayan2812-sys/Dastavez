// The background of every page: contour lines traced from the edge of the real flood of 30 September 2025.
// The lines are two ready-made pictures. Near the pointer a round window shows them brighter. Only its place changes,
// which the graphics card does alone, so nothing is ever drawn again while the pointer moves.
import { useEffect, useRef } from 'react';
import { calm } from './motion.jsx';

const all = new Set(),
  R = 230; // half the width of the window
let id = 0,
  x = 0,
  y = 0,
  tx = 0,
  ty = 0,
  known = false;

function step() {
  x += (tx - x) * 0.18;
  y += (ty - y) * 0.18;
  const near = Math.abs(tx - x) + Math.abs(ty - y) < 0.5,
    boxes = [...all].map((el) => el.getBoundingClientRect()); // first read everything, then write
  let k = 0;
  for (const el of all) {
    const b = boxes[k++],
      lit = el.firstChild,
      on = x > b.left - R && x < b.right + R && y > b.top - R && y < b.bottom + R;
    lit.classList.toggle('on', on);
    if (!on) continue;
    const dx = Math.round(x - b.left - R),
      dy = Math.round(y - b.top - R);
    lit.style.transform = `translate3d(${dx}px,${dy}px,0)`;
    lit.firstChild.style.transform = `translate3d(${-dx}px,${-dy}px,0)`;
  }
  id = near ? 0 : requestAnimationFrame(step);
}
function move(e) {
  tx = e.clientX;
  ty = e.clientY;
  if (!known) [x, y, known] = [tx, ty, true];
  if (!id) id = requestAnimationFrame(step);
}

/** `on` names the surface below the lines: ground, rail, sheet or paper. */
export default function Lines({ on = 'ground' }) {
  const el = useRef(null);
  useEffect(() => {
    if (calm() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;
    const me = el.current;
    if (!all.size) addEventListener('pointermove', move, { passive: true });
    all.add(me);
    return () => {
      all.delete(me);
      if (all.size) return;
      removeEventListener('pointermove', move);
      cancelAnimationFrame(id);
      id = 0;
    };
  }, []);
  return (
    <div className={`lines on-${on}`} ref={el} aria-hidden="true">
      <div>
        <i />
      </div>
    </div>
  );
}
