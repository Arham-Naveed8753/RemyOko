import { clamp } from './math';

interface LoopLine {
  width: number;
  height: number;
  radius: number;
}

/** The site's line as a small drawing: level, round one loop, then level again. */
export function loopLine({ width, height, radius }: LoopLine): string {
  const pad = 6;
  const base = height / 2 + radius;
  let d = '';
  for (let i = 0; i <= 72; i++) {
    const u = i / 72;
    const s = clamp((u - 0.29) / 0.36, 0, 1);
    const turn = 2 * Math.PI * s * s * (3 - 2 * s);
    const x = pad + (width - pad * 2) * u + radius * Math.sin(turn);
    const y = base - radius * (1 - Math.cos(turn));
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}
