// Scrolls a stretch of a page one stop at a time, like the board: one scroll, swipe or key press, one stop.
// Above and below that stretch the page scrolls as usual.
import { gsap } from 'gsap';
import { WheelGate, wheelDelta } from './wheel';

const NEAR = 2; // pixels; scroll positions are rounded

export function stepScroll(page: HTMLElement, stops: () => number[]) {
  let glide: gsap.core.Tween | null = null;
  let letGo = 0; // the way the page is scrolling out past the last stop, or 0
  let heading = 0; // where the browser's own smooth scrolling will end up
  let lastWheel = 0;

  const moving = () => !!glide && glide.progress() < 0.85;
  const nextStop = (way: number) => {
    const y = page.scrollTop;
    return way > 0 ? stops().find((stop) => stop > y + NEAR) : stops().findLast((stop) => stop < y - NEAR);
  };
  const inside = () => {
    const list = stops();
    return list.length > 0 && page.scrollTop >= list[0] - NEAR && page.scrollTop <= list[list.length - 1] + NEAR;
  };
  /** The first stop a scroll from outside would run into. */
  const entry = (from: number, to: number) => {
    const list = stops();
    if (!list.length) return undefined;
    const [first, last] = [list[0], list[list.length - 1]];
    if (from < first - NEAR && to >= first) return first;
    if (from > last + NEAR && to <= last) return last;
    return undefined;
  };

  const glideTo = (to: number, arriving = false) => {
    glide?.kill();
    letGo = 0;
    const scroll = { y: page.scrollTop };
    glide = gsap.to(scroll, {
      y: to,
      duration: arriving ? 0.8 : 1,
      ease: arriving ? 'power3.out' : 'power2.inOut', // arriving, the page is already on its way
      onUpdate: () => { page.scrollTop = scroll.y; },
      onComplete: () => {
        glide = null;
        page.style.overflowY = '';
      },
    });
  };

  const gate = new WheelGate(moving, (way) => {
    const to = nextStop(way);
    if (to === undefined) letGo = way;
    else glideTo(to);
  });

  page.addEventListener('wheel', (event) => {
    if (event.ctrlKey || !stops().length) return;
    const delta = wheelDelta(event);
    const way = Math.sign(delta);
    const y = page.scrollTop;
    if (letGo && letGo !== way) letGo = 0;
    if (glide || (inside() && !letGo)) {
      event.preventDefault();
      gate.push(delta, event.timeStamp);
      return;
    }
    heading = (event.timeStamp - lastWheel < 200 ? heading : y) + delta;
    lastWheel = event.timeStamp;
    const to = inside() ? undefined : entry(y, heading);
    if (to === undefined) return;
    event.preventDefault();
    gate.push(delta, event.timeStamp);
    gate.spend();
    glideTo(to, true);
  }, { passive: false });

  page.addEventListener('keydown', (event) => {
    const reach = page.clientHeight * 0.88;
    const distance = { ArrowDown: 40, ArrowUp: -40, PageDown: reach, PageUp: -reach, ' ': event.shiftKey ? -reach : reach }[event.key];
    if (!distance || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === ' ' && (event.target as Element).closest('a, button')) return;
    if (moving()) return event.preventDefault();
    const to = inside() ? nextStop(distance) : entry(page.scrollTop, page.scrollTop + distance);
    if (to === undefined) return;
    event.preventDefault();
    glideTo(to);
  });

  /* Touch. Within the stretch a swipe is taken over from its first move; coming in from outside, the
     browser is already scrolling, so it is stopped at the first stop it reaches. */
  let touch: { y: number; within: boolean; used: boolean } | null = null;
  let touchedAt = -Infinity;
  let before = page.scrollTop;
  page.addEventListener('touchstart', (event) => {
    touch = { y: event.touches[0].clientY, within: inside(), used: moving() };
  }, { passive: true });
  page.addEventListener('touchmove', (event) => {
    touchedAt = performance.now();
    if (!touch || !event.cancelable || event.touches.length > 1) return;
    const distance = touch.y - event.touches[0].clientY;
    if (touch.used) return event.preventDefault();
    if (!touch.within || !distance) return;
    const to = nextStop(distance);
    if (to === undefined) {
      touch.within = false; // past the last stop: the page takes over again
      return;
    }
    event.preventDefault();
    if (Math.abs(distance) < 24) return;
    touch.used = true;
    glideTo(to);
  }, { passive: false });
  page.addEventListener('scroll', () => {
    const y = page.scrollTop;
    const to = entry(before, y);
    before = y;
    if (glide || to === undefined || performance.now() - touchedAt > 2500) return;
    if (touch) touch.used = true;
    page.style.overflowY = 'hidden'; // holds off the browser's own momentum until the page is at rest
    glideTo(to, true);
  }, { passive: true });

  return () => glide?.kill();
}
