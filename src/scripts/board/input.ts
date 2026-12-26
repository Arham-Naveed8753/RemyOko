// Wheel, drag and keys. One scroll, swipe or key press moves one card, never two.
import { clamp } from '../math';

export interface Tour {
  /** The stop being shown or travelled to; between stops during a drag. */
  readonly target: number;
  /** The last whole stop asked for. */
  readonly stop: number;
  readonly over: boolean;
  readonly tall: boolean;
  /** False while a project or About page covers the board. */
  readonly active: boolean;
  moving(): boolean;
  go(stop: number): void;
  /** Leans towards a neighbouring stop while a finger is down. */
  lean(position: number): void;
  overview(): void;
  touched(): void;
}

const typing = () => document.activeElement?.matches('input, textarea, select') ?? false;

export function listen(home: HTMLElement, board: HTMLElement, tour: Tour) {
  const step = (way: number) => tour.go((tour.over ? 0 : Math.round(tour.target)) + way);

  /* A trackpad keeps sending events after the fingers lift. So while a card travels scrolling is
     locked, and afterwards the lock waits for the events to fade, or for a clear new push. */
  const wheel = { sum: 0, last: 0, mean: 0, spent: false };
  const notch = (delta: number, now: number) => {
    const size = Math.abs(delta);
    const quiet = now - wheel.last > 160;
    const push = size > 24 && size > wheel.mean * 1.9;
    wheel.last = now;
    wheel.mean = quiet ? size : wheel.mean * 0.8 + size * 0.2;
    if (quiet) {
      wheel.sum = 0;
      if (!tour.moving()) wheel.spent = false;
    }
    if (tour.moving() || (wheel.spent && !push)) return;
    wheel.spent = false;
    wheel.sum += delta;
    if (Math.abs(wheel.sum) < 14) return;
    const way = Math.sign(wheel.sum);
    wheel.sum = 0;
    wheel.spent = true;
    tour.touched();
    if (tour.over) tour.go(way > 0 ? 1 : 0);
    else step(way);
  };
  home.addEventListener('wheel', (event) => {
    if (event.ctrlKey) return; // pinch zoom
    const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    const box = (event.target as Element).closest('textarea, form');
    if (box && !tour.over && box.scrollHeight > box.clientHeight + 2) {
      const room = delta > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 1 : box.scrollTop > 0;
      if (room) return; // let the form scroll first
    }
    event.preventDefault();
    notch(delta * (event.deltaMode ? 30 : 1), event.timeStamp);
  }, { passive: false });

  let drag: { id: number; x: number; y: number; from: number; locked: boolean } | null = null;
  let dragged = false;
  board.addEventListener('pointerdown', (event) => {
    if (event.button || !event.isPrimary) return;
    if (!tour.over && (event.target as Element).closest('form, .pitch a')) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: tour.target, locked: tour.moving() };
    dragged = false;
  });
  addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id || tour.over) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(distance) > 8 && !dragged) {
      dragged = true;
      board.classList.add('grab');
      tour.touched();
    }
    if (!dragged || drag.locked) return;
    // a drag reaches the next card and no further
    tour.lean(clamp(drag.from + distance / (tour.tall ? 320 : 720), tour.stop - 1, tour.stop + 1));
  });
  const release = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { y, locked } = drag;
    drag = null;
    board.classList.remove('grab');
    if (tour.over) {
      if (y - event.clientY > 60) tour.go(1);
      return;
    }
    if (!dragged || locked) return;
    const leaned = tour.target - tour.stop;
    tour.go(tour.stop + (Math.abs(leaned) > 0.1 ? Math.sign(leaned) : 0));
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  // letting go of a drag over a card must not open it
  board.addEventListener('click', (event) => {
    if (!dragged) return;
    event.preventDefault();
    event.stopPropagation();
    dragged = false;
  }, true);
  board.addEventListener('dragstart', (event) => event.preventDefault());

  const ways: Record<string, number> = { ArrowLeft: -1, ArrowUp: -1, PageUp: -1, ArrowRight: 1, ArrowDown: 1, PageDown: 1 };
  addEventListener('keydown', (event) => {
    if (!tour.active || event.altKey || event.metaKey || event.ctrlKey) return;
    if (typing()) {
      if (event.key === 'Escape') (document.activeElement as HTMLElement).blur();
      return;
    }
    const way = ways[event.key];
    if (way) {
      event.preventDefault();
      if (!tour.moving()) step(way);
    } else if (event.key === 'Escape') tour.overview();
    else if (event.key === 'Home') tour.go(0);
    else if (event.key === 'End') tour.go(Infinity);
  });
}
