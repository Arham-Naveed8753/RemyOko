// Changing page. The board always stays put; project and About pages open over it and close back into it.
import { navigate, swapFunctions } from 'astro:transitions/client';
import { gsap } from 'gsap';
import { board, type Spot } from './board/index';
import { calm, curves } from './motion';

let leaving: HTMLElement | null = null; // the page being left; it stays on screen until the move is over
let motion: gsap.core.Timeline | null = null;

const currentPage = () => document.querySelector<HTMLElement>('main.page:not([inert])');

document.addEventListener('astro:before-swap', (event) => {
  if (event.navigationType === 'traverse') board.returning();
  event.swap = () => {
    motion?.progress(1);
    leaving = currentPage();
    if (leaving) leaving.inert = true;

    const incoming = event.newDocument;
    swapFunctions.deselectScripts(incoming);
    swapFunctions.swapRootAttributes(incoming);
    swapFunctions.swapHeadElements(incoming);
    const around = (body: HTMLElement) => [...body.childNodes].filter((node) => (node as Element).id !== 'home');
    around(document.body).forEach((node) => { if (node !== leaving) node.remove(); });
    document.body.append(...around(incoming.body));
  };
});

// the board has already moved to the new address by now: it listens first
document.addEventListener('astro:after-swap', () => {
  const page = currentPage();
  const old = leaving;
  leaving = null;
  if (page) open(page, old);
  else if (old) close(old);
});

/** Setting a page up takes a moment. Moving before it is done would make the move jump. */
function whenSettled(run: () => void) {
  document.addEventListener('astro:page-load', () => requestAnimationFrame(() => requestAnimationFrame(run)), { once: true });
}

function play(timeline: gsap.core.Timeline) {
  motion = timeline;
  whenSettled(() => { if (motion === timeline) timeline.play(); });
}

const home = document.querySelector<HTMLElement>('#home')!;
/** About is a sheet that slides over the board, which drifts away a little underneath. */
const SHEET = { duration: 1, ease: curves.sheet, drift: -8 };

/** Phones zoom a project softly in and out of its card. Cutting the page to shape there redraws all of it on every frame. */
const onPhone = () => home.classList.contains('tall');
const middle = (box: DOMRect) => `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;

const FULL = 'inset(0px 0px 0px 0px round 0px)';

function inset({ box, radius }: Spot) {
  const sides = [box.top, innerWidth - box.right, innerHeight - box.bottom, box.left];
  return `inset(${sides.map((side) => `${Math.max(0, side)}px`).join(' ')} round ${radius}px)`;
}

/** Where a page grows from: the end of the last page, its own card if you can see it, or the bottom edge. */
function origin(page: HTMLElement, old: HTMLElement | null): Spot {
  const next = old?.querySelector<HTMLAnchorElement>('.next');
  if (next?.pathname === location.pathname) {
    const box = next.getBoundingClientRect();
    if (box.top < innerHeight) return { box, logo: next.querySelector('.logo')!.getBoundingClientRect(), radius: 0 };
  }
  return board.spot(page.dataset.project) ?? { box: new DOMRect(0, innerHeight, innerWidth, 0), radius: 0 };
}

/** The outermost elements that start below the visible part of the screen. */
function belowFold(root: Element): HTMLElement[] {
  return ([...root.children] as HTMLElement[]).flatMap((child) => {
    const { top, bottom } = child.getBoundingClientRect();
    if (top >= innerHeight) return [child];
    return bottom > innerHeight ? belowFold(child) : [];
  });
}

function open(page: HTMLElement, old: HTMLElement | null) {
  const finish = () => {
    motion = null;
    old?.remove();
    page.querySelector('h1')?.focus({ preventScroll: true });
  };
  if (calm.matches) return finish();

  // what is further down waits until the page has arrived; drawing it on the way makes the move stutter
  const below = belowFold(page);
  below.forEach((element) => { element.style.visibility = 'hidden'; });
  const timeline = gsap.timeline({
    paused: true,
    onComplete: () => {
      below.forEach((element) => { element.style.visibility = ''; });
      finish();
    },
  });
  play(timeline);
  const { duration, ease, drift } = SHEET;
  if (!page.dataset.project) {
    timeline
      .fromTo(page, { yPercent: 100 }, { yPercent: 0, duration, ease, clearProps: 'transform' }, 0)
      .fromTo(home, { yPercent: 0 }, { yPercent: drift, duration, ease, clearProps: 'transform' }, 0);
    return;
  }
  const from = origin(page, old);
  if (onPhone()) {
    timeline.fromTo(page, { opacity: 0, scale: 0.9, transformOrigin: middle(from.box) },
      { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out', clearProps: 'opacity,transform,transformOrigin' }, 0);
    return;
  }
  timeline.fromTo(page, { clipPath: inset(from) }, { clipPath: FULL, duration: 0.78, ease: curves.open, clearProps: 'clipPath' }, 0);
  const logo = page.querySelector('.lead .logo');
  if (logo && from.logo) {
    const to = logo.getBoundingClientRect();
    timeline.from(logo, {
      x: from.logo.left - to.left,
      y: from.logo.top - to.top,
      scale: from.logo.width / to.width,
      transformOrigin: '0 0',
      duration: 0.78,
      ease: curves.open,
      clearProps: 'transform,transformOrigin',
    }, 0);
  }
  const info = page.querySelector('.lead .info');
  if (info) timeline.from(info, { opacity: 0, y: 40, duration: 0.6, ease: curves.out, clearProps: 'opacity,transform' }, 0.42);
}

function close(page: HTMLElement) {
  const { project } = page.dataset;
  const finish = () => {
    motion = null;
    page.remove();
    if (project && !currentPage()) board.focus(project);
  };
  if (calm.matches) return finish();

  page.style.overflow = 'hidden';
  const timeline = gsap.timeline({ paused: true, onComplete: finish });
  play(timeline);
  if (!project) {
    const { duration, ease, drift } = SHEET;
    timeline
      .fromTo(page, { yPercent: 0 }, { yPercent: 100, duration, ease }, 0)
      .fromTo(home, { yPercent: drift }, { yPercent: 0, duration, ease, clearProps: 'transform' }, 0);
    return;
  }
  const spot = board.spot(project);
  if (onPhone()) {
    timeline.to(page, { opacity: 0, scale: 0.9, transformOrigin: spot ? middle(spot.box) : '50% 50%', duration: 0.3, ease: 'power1.inOut' });
    return;
  }
  if (spot) timeline.fromTo(page, { clipPath: FULL }, { clipPath: inset(spot), duration: 0.56, ease: curves.close });
  else timeline.to(page, { yPercent: 100, duration: 0.48, ease: curves.drop });
}

const goBack = () => {
  board.returning();
  navigate(board.address);
};

document.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || !(event.target as Element).closest('.page .back')) return;
  event.preventDefault(); // the link itself leads to /projects; this returns to wherever the board was left
  goBack();
}, true);
addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && currentPage()) goBack();
});

// a page opened by its own address should scroll with the keyboard straight away
currentPage()?.querySelector('h1')?.focus({ preventScroll: true });
