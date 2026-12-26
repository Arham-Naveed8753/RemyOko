// Paints the pegs and the line on the canvas.
import { clamp, mix } from '../math';
import type { Camera, Point, Screen } from './camera';

const PEG_GAP = 48;

export interface Stretch { from: number; to: number; alpha: number }

export function drawBoard(
  ctx: CanvasRenderingContext2D,
  { width, height }: Screen,
  density: number,
  camera: Camera,
  pegColour: string,
  points: Point[],
  stretches: Stretch[],
) {
  const { x, y, z } = camera;
  const sx = (v: number) => (v - x) * z + width / 2;
  const sy = (v: number) => (v - y) * z + height / 2;
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const gap = PEG_GAP * z;
  const radius = 3 * z;
  const offset = (v: number) => (((v % gap) + gap) % gap) - gap;
  ctx.fillStyle = pegColour;
  ctx.beginPath();
  for (let px = offset(sx(0)); px < width + gap; px += gap) {
    for (let py = offset(sy(0)); py < height + gap; py += gap) {
      ctx.moveTo(px + radius, py);
      ctx.arc(px, py, radius, 0, 2 * Math.PI);
    }
  }
  ctx.fill();

  ctx.strokeStyle = '#fff';
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, 5 * z);
  for (const { from, to, alpha } of stretches) {
    const end = clamp(to, 0, points.length - 1);
    if (end <= from) continue;
    const whole = Math.floor(end);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(sx(points[from].x), sy(points[from].y));
    for (let i = from + 1; i <= whole; i++) ctx.lineTo(sx(points[i].x), sy(points[i].y));
    if (whole < end) {
      const a = points[whole];
      const b = points[whole + 1];
      ctx.lineTo(sx(mix(a.x, b.x, end - whole)), sy(mix(a.y, b.y, end - whole)));
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
