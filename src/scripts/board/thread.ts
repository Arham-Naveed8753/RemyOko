// The white line: out of the last letter of the name, round one loop, then from card to card.
import { mix } from '../math';
import type { Point, Screen } from './camera';

export interface Thread {
  points: Point[];
  /** Index in points where the line reaches each stop. */
  marks: number[];
}

/** The last word of the name, measured on screen with the start page in view. */
export interface Tail { right: number; bottom: number; fontSize: number }

function bezier(a: Point, b: Point, c: Point, d: Point, steps: number): Point[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = i / steps;
    const s = 1 - t;
    const at = (k: 'x' | 'y') => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k];
    return { x: at('x'), y: at('y') };
  });
}

export function drawThread(cards: Point[], start: Point, tail: Tail, { width, height, tall }: Screen): Thread {
  // the first stretch is worked out in screen pixels, then moved onto the board
  const toBoard = (p: Point) => ({ x: start.x + p.x - width / 2, y: start.y + p.y - height / 2 });
  const first = { x: cards[0].x - start.x + width / 2, y: cards[0].y - start.y + height / 2 };
  const from = { x: tail.right - tail.fontSize * 0.02, y: tail.bottom - tail.fontSize * 0.3 };
  const radius = Math.min(tail.fontSize * 0.27, height * 0.12, (width - from.x) * 0.32);
  const loop = { x: mix(from.x, width, tall ? 0.52 : 0.4), y: from.y + radius * 0.42 };
  const run = loop.x - from.x;

  const points = [
    ...bezier(from, { x: from.x + run * 0.4, y: from.y }, { x: loop.x - run * 0.45, y: loop.y }, loop, 30),
    ...Array.from({ length: 60 }, (_, i) => {
      const angle = (i / 60) * 2 * Math.PI;
      return { x: loop.x + Math.sin(angle) * radius, y: loop.y - radius + Math.cos(angle) * radius };
    }),
    ...bezier(loop, { x: mix(loop.x, width, 0.55), y: loop.y }, { x: first.x - 230, y: first.y - 116 }, first, 70),
  ].map(toBoard);
  const marks = [0, points.length];

  // between the cards: a shallow wave that joins without a kink, or a wide turn down to the next row
  for (let i = 0; i < cards.length - 1; i++) {
    const a = cards[i];
    const b = cards[i + 1];
    const dx = b.x - a.x;
    if (Math.abs(a.y - b.y) > 5) {
      const out = (a.x > 0 ? 1 : -1) * (tall ? 260 : 400);
      const drop = Math.abs(out) * 0.43;
      points.push(...bezier(a, { x: a.x + out, y: a.y + drop }, { x: b.x + out, y: b.y - drop }, b, 50));
    } else {
      points.push(...bezier(a, { x: a.x + dx * 0.35, y: a.y + 80 }, { x: a.x + dx * 0.65, y: a.y - 80 }, b, 50));
    }
    marks.push(points.length);
  }
  points.push(cards[cards.length - 1]);
  return { points, marks };
}
