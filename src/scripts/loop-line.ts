import { gsap } from 'gsap';
import { clamp } from './math';

interface LoopLine {
  width: number;
  height: number;
  radius: number;
  /** Size of the arrow head once the line is pulled straight. */
  head: number;
}

const PAD = 6;

/** The site's line as a small drawing. loop 1 is one full loop, loop 0 is pulled straight. */
export function loopLine({ width, height, radius }: LoopLine, loop = 1): string {
  const r = radius * loop;
  const base = height / 2 + r;
  let d = '';
  for (let i = 0; i <= 72; i++) {
    const u = i / 72;
    const s = clamp((u - 0.29) / 0.36, 0, 1);
    const turn = 2 * Math.PI * s * s * (3 - 2 * s);
    const x = PAD + (width - PAD * 2) * u + r * Math.sin(turn);
    const y = base - r * (1 - Math.cos(turn));
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function arrowHead({ width, height, radius, head }: LoopLine, loop: number): string {
  const x = width - PAD;
  const y = height / 2 + radius * loop;
  const size = head * (1 - loop);
  return `M${x - size} ${y - size}L${x} ${y}L${x - size} ${y + size}`;
}

/** Pulls the line in an svg (two paths: line, arrow head) straight or lets it loop again. */
export function pullLine(svg: SVGSVGElement, shape: LoopLine, calm: MediaQueryList) {
  const [line, arrow] = svg.querySelectorAll('path');
  const state = { loop: 1 };
  const draw = () => {
    line.setAttribute('d', loopLine(shape, state.loop));
    arrow.setAttribute('d', state.loop > 0.97 ? '' : arrowHead(shape, state.loop));
  };
  return (loop: number) => {
    gsap.to(state, { loop, duration: calm.matches ? 0 : 0.62, ease: 'power3.out', overwrite: true, onUpdate: draw });
  };
}
