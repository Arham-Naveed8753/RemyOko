import { gsap } from 'gsap';
import { drawFrame, FRAME_SIZE, FRAMES, loadFrames } from './board/frames';
import { calm } from './motion';

const DRAG = 2.6; // how quickly a spin dies down

/** A product you can turn by dragging or with the arrow keys. Returns what to do when it comes into view. */
export function turntable(canvas: HTMLCanvasElement, id: string) {
  const ctx = canvas.getContext('2d')!;
  const turn = { angle: 0 }; // in frames
  let speed = 0; // frames per second
  let shown: number | null = null;
  let held = false;
  let lastX = 0;

  const still = new Image();
  still.src = `/img/card_${id}.webp`;
  still.decode().then(() => { if (shown === null) ctx.drawImage(still, 0, 0, FRAME_SIZE, FRAME_SIZE); }, () => {});

  const draw = () => {
    const frame = Math.round(turn.angle);
    if (frame !== shown && drawFrame(ctx, id, frame)) shown = frame;
  };

  canvas.addEventListener('pointerdown', (event) => {
    held = true;
    speed = 0;
    lastX = event.clientX;
    gsap.killTweensOf(turn);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!held) return;
    const moved = ((event.clientX - lastX) / canvas.clientWidth) * FRAMES * 0.9;
    lastX = event.clientX;
    turn.angle += moved;
    speed = speed * 0.5 + moved * 30;
    draw();
  });
  const release = () => {
    if (!held) return;
    held = false;
    if (calm.matches || Math.abs(speed) < 0.4) return;
    // coast to a stop
    const duration = Math.log(Math.abs(speed) / 0.4) / DRAG;
    const reach = 1 - Math.exp(-DRAG * duration);
    gsap.to(turn, {
      angle: turn.angle + (speed / DRAG) * reach,
      duration,
      ease: (progress) => (1 - Math.exp(-DRAG * duration * progress)) / reach,
      onUpdate: draw,
    });
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    gsap.killTweensOf(turn);
    turn.angle += step;
    draw();
  });

  return async () => {
    await loadFrames(id);
    if (held || turn.angle) return draw(); // already being turned
    if (calm.matches) return;
    // one full turn to show that it can
    gsap.fromTo(turn, { angle: -FRAMES }, { angle: 0, duration: 2.6, ease: 'power2.out', onUpdate: draw });
  };
}
