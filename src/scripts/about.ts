// What moves on the About page, one function per section.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { drawFrame, FRAMES, loadFrames } from './board/frames';
import { knot, pullLine, startLine } from './loop-line';
import { calm, curves } from './motion';

gsap.registerPlugin(ScrollTrigger);

const hovers = matchMedia('(hover: hover)');
const all = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => [...root.querySelectorAll<T>(selector)];
const one = <T extends Element = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;

function desk(page: HTMLElement) {
  const note = one(page, '.note');
  const things = all<HTMLButtonElement>(page, '.photo button');
  const pickUp = (thing: HTMLButtonElement) => {
    if (thing.getAttribute('aria-pressed') === 'true') return;
    things.forEach((other) => other.setAttribute('aria-pressed', String(other === thing)));
    one(note, 'h3').textContent = thing.getAttribute('aria-label');
    one(note, 'p').textContent = thing.dataset.text!;
    if (!calm.matches) gsap.fromTo(note, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.26, ease: 'power1.out', overwrite: true });
  };
  things.forEach((thing) => {
    thing.addEventListener('click', () => pickUp(thing));
    thing.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') pickUp(thing); });
  });
}

/** The line that runs out of the last word of a big heading. */
function drawSwash(section: HTMLElement) {
  const swash = one<SVGSVGElement>(section, '.swash');
  const box = section.getBoundingClientRect();
  const end = one(section, '.end'); // its place in the layout, even while the heading is still moving
  const size = parseFloat(getComputedStyle(end).fontSize);
  const x = end.offsetLeft + end.offsetWidth + size * 0.05;
  const y = end.offsetTop + end.offsetHeight - size * 0.3;
  const room = box.width - x;
  swash.style.display = room > 120 ? '' : 'none';
  if (room <= 120) return;
  const r = Math.min(size * 0.3, room * 0.2);
  const cx = x + room * 0.46;
  const base = y + r * 0.35;
  swash.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  one(swash, 'path').setAttribute('d',
    `M${x} ${y}C${x + room * 0.2} ${y} ${cx - room * 0.2} ${base} ${cx} ${base}` +
    `A${r} ${r} 0 1 0 ${cx - 0.1} ${base}` +
    `C${cx + room * 0.24} ${base} ${box.width - room * 0.2} ${y - r * 1.7} ${box.width + 20} ${y - r * 1.9}`);
}

/** "How a project goes": plays once. The line runs through the cards, and each settles on its pin as the line gets there. */
function steps(page: HTMLElement) {
  const way = one(page, '.way');
  const track = one(way, '.track');
  const run = one<SVGPathElement>(track, '.run');
  const cards = all(track, 'li');
  const line = { drawn: 0 };
  let side = true; // cards side by side, or stacked
  let reached: number[] = []; // how far along the line each card hangs

  const show = () => {
    run.style.strokeDashoffset = String(1 - line.drawn);
    if (!side) return;
    cards.forEach((card, i) => {
      if (line.drawn >= reached[i] && !card.classList.contains('on')) card.classList.add('on');
    });
  };

  /** Fits the line to the cards; needed whenever the page changes size. */
  const measure = () => {
    drawSwash(way);
    side = cards[1].offsetLeft - cards[0].offsetLeft > 40;
    const width = track.offsetWidth;
    const mid = cards.map((card) => [card.offsetLeft + card.offsetWidth / 2, card.offsetTop + card.offsetHeight / 2]);
    let d = `M${mid[0][0]} -30L${mid[3][0]} ${track.offsetHeight}`;
    if (side) {
      const [x, y] = mid[0];
      d = `M-40 ${y + 60}C${x * 0.3} ${y + 60} ${x * 0.6} ${y} ${x} ${y}`;
      mid.slice(1).forEach(([bx, by], i) => {
        const [ax, ay] = mid[i];
        const bend = (bx - ax) * 0.45;
        d += `C${ax + bend} ${ay} ${bx - bend} ${by} ${bx} ${by}`;
      });
      const [ex, ey] = mid[3];
      d += `C${ex + 120} ${ey} ${width - 60} ${ey - 90} ${width + 40} ${ey - 90}`;
    }
    one(track, 'svg').setAttribute('viewBox', `0 0 ${width} ${track.offsetHeight}`);
    all<SVGPathElement>(track, 'path').forEach((path) => path.setAttribute('d', d));

    const length = run.getTotalLength();
    reached = [];
    for (let i = 0; i <= 240; i++) {
      const { x } = run.getPointAtLength((length * i) / 240);
      while (reached.length < cards.length && x >= cards[reached.length].offsetLeft - 6) reached.push(i / 240);
    }
    show();
  };

  measure();
  way.classList.add('live');
  if (calm.matches) {
    way.classList.add('seen');
    cards.forEach((card) => card.classList.add('on'));
    line.drawn = 1;
    show();
    return measure;
  }
  const once = (trigger: HTMLElement, start: string, onEnter: () => void) =>
    ScrollTrigger.create({ trigger, scroller: page, start, once: true, onEnter });
  once(way, 'top 65%', () => way.classList.add('seen')); // the heading and its line
  once(track, 'top 78%', () => gsap.to(line, { drawn: 1, duration: 2.4, ease: 'power1.inOut', onUpdate: show }));
  cards.forEach((card) => once(card, 'top 82%', () => { if (!side) card.classList.add('on'); }));
  return measure;
}

/** The shelf: products land in turn, and the one you reach for takes over the room. */
function shelf(page: HTMLElement) {
  const root = one(page, '.shelf');
  const row = one(root, '.row7');
  const tints = one(root, '.tints');
  const spots = all<HTMLAnchorElement>(row, 'a');
  let now = -1;
  let spin: gsap.core.Tween | null = null;

  const flood = (colour: string, from?: HTMLElement) => {
    const room = root.getBoundingClientRect();
    const spot = from?.getBoundingClientRect();
    const x = spot ? spot.left + spot.width / 2 - room.left : room.width / 2;
    const y = spot ? spot.top + spot.height * 0.55 - room.top : room.height;
    const tint = document.createElement('i');
    tint.style.background = colour;
    const old = [...tints.children];
    tints.append(tint);
    const clear = () => old.forEach((other) => other.remove());
    if (calm.matches) return clear();
    const reach = Math.hypot(Math.max(x, room.width - x), Math.max(y, room.height - y)) + 10;
    gsap.fromTo(tint, { clipPath: `circle(0px at ${x}px ${y}px)` },
      { clipPath: `circle(${reach}px at ${x}px ${y}px)`, duration: 0.72, ease: curves.flood, onComplete: clear });
  };

  /** One full turn on the spot, once its frames are in. */
  const turn = async (spot: HTMLElement, i: number) => {
    if (calm.matches || !hovers.matches) return;
    const id = spot.dataset.id!;
    await loadFrames(id);
    if (now !== i || !page.isConnected) return;
    const ctx = one<HTMLCanvasElement>(spot, 'canvas').getContext('2d')!;
    const state = { frame: 0 };
    let shown = 0;
    const settle = () => spot.classList.remove('turning');
    spin = gsap.to(state, {
      frame: FRAMES,
      duration: 1.7,
      ease: 'power1.inOut',
      onUpdate: () => {
        const frame = Math.round(state.frame) % FRAMES;
        if (frame === shown) return;
        shown = frame;
        spot.classList.toggle('turning', frame !== 0 && drawFrame(ctx, id, frame));
      },
      onComplete: settle,
      onInterrupt: settle,
    });
  };

  const reachFor = (i: number) => {
    if (i === now) return;
    now = i;
    spin?.kill();
    spin = null;
    const spot = spots[i];
    root.classList.toggle('lit', !!spot);
    spots.forEach((other, k) => {
      other.classList.toggle('now', k === i);
      const step = k - i;
      other.style.setProperty('--x', !spot || !step ? '0%' : `${Math.sign(step) * (Math.abs(step) === 1 ? 19 : 11)}%`);
    });
    root.style.color = spot?.dataset.ink ?? '';
    if (!spot) return flood('#fff');
    one(root, '.brand').replaceChildren(one<HTMLTemplateElement>(spot, 'template').content.cloneNode(true));
    one(root, '.says').textContent = spot.dataset.line!;
    flood(spot.dataset.bg!, spot);
    turn(spot, i);
  };

  spots.forEach((spot, i) => {
    // only when the mouse itself moves, not when scrolling slides a product under it
    spot.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) reachFor(i);
    });
    spot.addEventListener('focus', () => { if (spot.matches(':focus-visible')) reachFor(i); });
  });
  row.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') reachFor(-1); });
  row.addEventListener('focusout', (event) => {
    if (!row.contains(event.relatedTarget as Node | null) && !row.matches(':hover')) reachFor(-1);
  });

  // on a phone, the product you have swiped to the middle is the one you are reaching for
  let pause = 0;
  row.addEventListener('scroll', () => {
    clearTimeout(pause);
    pause = window.setTimeout(() => {
      if (row.scrollWidth <= row.clientWidth + 4 || !root.classList.contains('set')) return;
      const centre = (el: Element) => { const { left, width } = el.getBoundingClientRect(); return left + width / 2; };
      const away = spots.map((spot) => Math.abs(centre(spot) - centre(row)));
      reachFor(away.indexOf(Math.min(...away)));
    }, 70);
  }, { passive: true });

  // unpack the pictures before they are needed, so the scroll doesn't stop for them
  ScrollTrigger.create({
    trigger: root,
    scroller: page,
    start: 'top-=150% bottom',
    once: true,
    onEnter: () => all<HTMLImageElement>(row, 'img').forEach((photo) => {
      photo.loading = 'eager';
      photo.decode().catch(() => {}); // it still shows once it has loaded
    }),
  });
  if (!calm.matches) root.classList.add('wait');
  ScrollTrigger.create({
    trigger: root,
    scroller: page,
    start: 'top+=45% bottom',
    once: true,
    onEnter: () => {
      root.classList.add('set');
      setTimeout(() => root.classList.add('done'), 1700);
    },
  });
}

/** Questions: the line beside each one pulls straight as its answer slides out. One open at a time. */
function questions(page: HTMLElement) {
  const items = all(page, '.qa').map((el) => ({
    el,
    button: one<HTMLButtonElement>(el, 'button'),
    path: one<SVGPathElement>(el, 'path'),
    loop: el.classList.contains('open') ? 0 : 1,
  }));
  const set = (item: (typeof items)[number], open: boolean) => {
    if (item.el.classList.contains('open') === open) return;
    item.el.classList.toggle('open', open);
    item.button.setAttribute('aria-expanded', String(open));
    gsap.to(item, {
      loop: open ? 0 : 1,
      duration: calm.matches ? 0 : 0.48,
      ease: 'power2.out',
      overwrite: true,
      onUpdate: () => item.path.setAttribute('d', knot(item.loop)),
    });
  };
  items.forEach((item) => item.button.addEventListener('click', () => {
    const open = !item.el.classList.contains('open');
    items.forEach((other) => set(other, other === item && open));
  }));
}

/** "Start a project": reach for it and the products stand up while the line pulls into an arrow. */
function startLink(page: HTMLElement) {
  const link = one(page, '.counter');
  const pull = pullLine(one<SVGSVGElement>(link, 'svg'), startLine, calm);
  const reach = (on: boolean) => {
    if (link.classList.contains('up') === on) return;
    link.classList.toggle('up', on);
    pull(on ? 0 : 1);
  };
  link.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') reach(true); });
  link.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse' && !link.matches(':focus-visible')) reach(false); });
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) reach(true); });
  link.addEventListener('blur', () => reach(false));
  // without a mouse, it happens when the link is in view
  ScrollTrigger.create({
    trigger: link,
    scroller: page,
    start: 'top+=85% bottom',
    end: 'bottom-=85% top',
    onToggle: ({ isActive }) => { if (!hovers.matches) reach(isActive); },
  });
}

let sizes: ResizeObserver | null = null;

document.addEventListener('astro:page-load', () => {
  const page = document.querySelector<HTMLElement>('main.about:not([inert])');
  if (!page) return;
  const measureSteps = steps(page);
  let measured = '';
  const measure = () => {
    const size = `${page.clientWidth} ${page.clientHeight} ${document.fonts.status}`;
    if (!page.isConnected || page.inert || size === measured) return;
    measured = size;
    drawSwash(one(page, '.hello'));
    measureSteps();
    ScrollTrigger.refresh();
  };
  measure();
  desk(page);
  shelf(page);
  questions(page);
  startLink(page);
  sizes = new ResizeObserver(measure);
  sizes.observe(page);
  document.fonts.ready.then(measure);
});

document.addEventListener('astro:before-swap', () => {
  sizes?.disconnect();
  sizes = null;
  ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
});
