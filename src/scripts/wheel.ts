/** How far a wheel event asks to go, in pixels, along whichever axis it moves most. */
export function wheelDelta(event: WheelEvent) {
  const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  return delta * (event.deltaMode ? 30 : 1);
}

/**
 * One scroll, one step. A trackpad keeps sending events after the fingers lift. So while something moves
 * scrolling is locked, and afterwards the lock waits for the events to fade, or for a clear new push.
 */
export class WheelGate {
  private sum = 0;
  private last = 0;
  private mean = 0;
  private spent = false;

  constructor(private moving: () => boolean, private step: (way: number) => void) {}

  push(delta: number, now: number) {
    const size = Math.abs(delta);
    const quiet = now - this.last > 160;
    const push = size > 24 && size > this.mean * 1.9;
    this.last = now;
    this.mean = quiet ? size : this.mean * 0.8 + size * 0.2;
    if (quiet) {
      this.sum = 0;
      if (!this.moving()) this.spent = false;
    }
    if (this.moving() || (this.spent && !push)) return;
    this.spent = false;
    this.sum += delta;
    if (Math.abs(this.sum) < 14) return;
    const way = Math.sign(this.sum);
    this.sum = 0;
    this.spent = true;
    this.step(way);
  }

  /** Uses up the scroll in progress, so the rest of it moves nothing. */
  spend() {
    this.sum = 0;
    this.spent = true;
  }
}
