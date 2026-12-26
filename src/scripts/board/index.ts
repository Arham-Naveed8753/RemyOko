// The board. It is kept across page changes, so this runs once per visit.
import { navigate } from 'astro:transitions/client';
import { gsap } from 'gsap';
import { pullLine } from '../loop-line';
import { clamp, mix } from '../math';
import { calm, Spring } from '../motion';
import { CARD, layOut, type Camera, type Layout, type Screen } from './camera';
import { drawBoard } from './draw';
import { drawFrame, loadFrames } from './frames';
import { listen } from './input';
import { hidePeek, watchPeek } from './peek';
import { drawThread, type Thread } from './thread';

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;

const home = $('#home');
const scene = $('#board');
const start = $('#start');
const name = $('.name', start);
const tail = $('#tail');
const signs = $('#signs');
const canvas = $<HTMLCanvasElement>('#pegs');
const ctx = canvas.getContext('2d')!;
const homeLink = $<HTMLAnchorElement>('#home-link');
const goButton = $<HTMLButtonElement>('#go');
const steps = $('#steps');
const prev = $<HTMLButtonElement>('#prev');
const next = $<HTMLButtonElement>('#next');
const pegColour = getComputedStyle(document.documentElement).getPropertyValue('--peg-hole');

const cards = [...document.querySelectorAll<HTMLElement>('.plate')].map((el) => ({
  el,
  id: el.dataset.id!,
  label: el.dataset.name!,
  product: el.querySelector('canvas')?.getContext('2d'),
  height: 0,
  frame: 0,
  angle: 0,
  spin: 0,
}));
const last = cards.length; // stop 0 is the start page, stop n is card n

const position = new Spring(); // along the tour, in stops
const camera: Camera = { x: 0, y: 0, z: 1 };
/** A straight trip to somewhere further than the next card. */
let flight: { from: Camera; open: number; done: number } | null = null;
/** The same trip on a phone, where cards change shape between the two views: one view fades into the other. */
let fade: gsap.core.Timeline | null = null;
let holding = false; // the old view stays as it is until it has faded out
let stop = 0;
let over = false; // pulled back to show every card
let open = 1; // 1: cards at their tour positions, 0: gathered for the overview
let drawn = 0; // how much of the line has been drawn, in points
let intro: gsap.core.Tween | null = null;
let cameraX: number | null = null; // last frame's, to know how fast it moves; null after a cut
let active = true;
let ticking = false;
let screen: Screen;
let layout: Layout;
let near: Thread;
let far: Thread;

/* ---------- layout ---------- */

function measure() {
  const width = home.clientWidth;
  const height = home.clientHeight;
  const tall = width / height < 0.92;
  screen = { width, height, tall };
  home.classList.toggle('tall', tall);
  home.classList.toggle('home-wide', !tall);
  const density = Math.min(2, devicePixelRatio || 1);
  canvas.width = width * density;
  canvas.height = height * density;

  // on a phone the name fills the space above the introduction
  name.style.fontSize = tall ? `${Math.min(width * 0.38, ($('.side').offsetTop - 84) / 1.72)}px` : '';
  layout = layOut(screen);
  signs.style.setProperty('--u', `${layout.cardWidth / 100}px`);
  signs.style.setProperty('--cw', `${layout.cardWidth}px`);
  signs.style.setProperty('--ps', `${layout.productSize}px`);

  start.style.transform = 'none';
  const { right, bottom } = tail.getBoundingClientRect();
  const end = { right, bottom, fontSize: parseFloat(getComputedStyle(name).fontSize) };
  near = drawThread(layout.near, layout.stops[0], end, screen);
  far = drawThread(layout.far, layout.stops[0], end, screen);
}

/** Where the camera belongs at a point along the tour, easing off a little between cards. */
function viewAt(p: number): Camera {
  if (over) return layout.overview;
  const i = clamp(Math.floor(p), 0, last - 1);
  const q = clamp(p, 0, last) - i;
  const f = q * q * (3 - 2 * q);
  const a = layout.stops[i];
  const b = layout.stops[i + 1];
  const dip = i ? 1 - 0.1 * Math.sin(Math.PI * f) ** 2 : 1;
  return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: a.z * (b.z / a.z) ** f * dip };
}

/* ---------- moving ---------- */

function wake() {
  if (ticking) return;
  ticking = true;
  gsap.ticker.add(tick);
}

function fly() {
  if (flight) gsap.killTweensOf(flight);
  flight = null;
  cameraX = null;
  if (calm.matches) {
    open = over ? 0 : 1;
    return;
  }
  if (screen.tall) return fadeOver();
  const trip = { from: { ...camera }, open, done: 0 };
  flight = trip;
  gsap.to(trip, { done: 1, duration: 1.1, ease: 'power3.inOut' });
}

/** Only opacity and scale move, on the board as a whole, so it stays smooth on a phone. */
function fadeOver() {
  fade?.kill();
  holding = true;
  const closer = over ? -1 : 1;
  fade = gsap.timeline({ onComplete: () => { fade = null; } })
    .to(scene, { opacity: 0, scale: 1 + closer * 0.07, duration: 0.2, ease: 'power1.in' })
    .add(() => {
      holding = false;
      cameraX = null;
      open = over ? 0 : 1;
      wake();
    })
    // a beat for the new view to be drawn while nothing shows
    .fromTo(scene, { scale: 1 - closer * 0.07 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out', clearProps: 'opacity,transform', immediateRender: false }, '+=0.05');
}

/** Ends any flight where it is heading. */
function land() {
  if (fade) {
    fade.kill();
    fade = null;
    holding = false;
    gsap.set(scene, { clearProps: 'opacity,transform' });
  }
  if (flight) gsap.killTweensOf(flight);
  flight = null;
  cameraX = null;
  open = over ? 0 : 1;
}

function go(to: number) {
  stop = clamp(to, 0, last);
  if (over || Math.abs(stop - position.value) > 1.5) {
    over = false;
    fly();
    position.set(stop);
  } else position.to(stop);
  wake();
}

function pullBack() {
  if (over) return;
  over = true;
  fly();
  stop = 0;
  position.set(0);
  wake();
}

const moving = () => !!flight || !!fade || Math.abs(position.target - position.value) > 0.07;

function tick(_time: number, delta: number) {
  if (holding) return;
  const dt = clamp(delta / 1000, 0.001, 0.033);
  const view = viewAt(position.value);
  if (flight) {
    // straight there, pulling back a little on long trips
    const { from, done } = flight;
    const distance = Math.hypot(view.x - from.x, view.y - from.y) * Math.min(view.z, from.z);
    const lift = !over && distance > screen.width * 1.4 ? 0.3 : 0;
    const z = from.z * (view.z / from.z) ** done;
    const along = Math.abs(view.z - from.z) < 0.02 ? done : (1 / z - 1 / from.z) / (1 / view.z - 1 / from.z);
    camera.x = mix(from.x, view.x, along);
    camera.y = mix(from.y, view.y, along);
    camera.z = z * (1 - lift * Math.sin(Math.PI * done) ** 2);
    open = mix(flight.open, over ? 0 : 1, done);
    if (done === 1) flight = null;
  } else Object.assign(camera, view);

  const swinging = sway(dt);
  const drawing = drawOn(dt);
  paint();
  label();

  if (flight || !position.resting || swinging || drawing) return;
  gsap.ticker.remove(tick);
  ticking = false;
  // turning frames only load once a card has stopped
  if (!screen.tall && !over && active) for (const i of [stop, stop - 1]) if (cards[i]?.product) loadFrames(cards[i].id);
}

/** Cards swing on their pins as the board moves under them. */
function sway(dt: number) {
  const speed = cameraX === null ? 0 : (-(camera.x - cameraX) * camera.z) / dt;
  cameraX = camera.x;
  let swinging = false;
  for (const card of cards) {
    card.spin += ((clamp(speed * 0.0007, -1.1, 1.1) - card.angle) * 46 - card.spin * 5.5) * dt;
    card.angle += card.spin * dt;
    if (!calm.matches && (Math.abs(card.spin) > 0.05 || Math.abs(card.angle) > 0.015)) swinging = true;
    else card.angle = card.spin = 0;
  }
  return swinging;
}

/** The line is drawn as far as you have travelled, a moment behind. */
function drawOn(dt: number) {
  if (intro) {
    if (!position.target && !over && active) return true;
    intro.kill();
    intro = null;
  }
  const p = position.value;
  const i = clamp(Math.floor(p), 0, last - 1);
  let want = near.points.length - 1;
  if (!over) want = p < 1 ? near.marks[1] : Math.min(want, mix(near.marks[i], near.marks[i + 1] ?? want, p - i));
  if (calm.matches || Math.abs(want - drawn) < 0.3) {
    drawn = want;
    return false;
  }
  drawn += (want - drawn) * (1 - Math.exp(-9 * dt));
  return true;
}

function paint() {
  const { width, height, tall } = screen;
  const zoom = layout.cardWidth / CARD.width;
  const x = (v: number) => (v - camera.x) * camera.z + width / 2;
  const y = (v: number) => (v - camera.y) * camera.z + height / 2;

  const points = open === 1 ? near.points
    : open === 0 ? far.points
    : near.points.map((p, i) => ({ x: mix(far.points[i].x, p.x, open), y: mix(far.points[i].y, p.y, open) }));
  const from = tall && over ? near.marks[1] : 0;
  // once you set off, the line ahead shows faintly
  const ahead = !over && position.value > 0.5 ? points.length - 1 : 0;
  drawBoard(ctx, screen, canvas.width / width, camera, pegColour, points, [
    { from, to: ahead, alpha: 0.4 },
    { from, to: drawn, alpha: 1 },
  ]);

  cards.forEach((card, i) => {
    const cx = mix(layout.far[i].x, layout.near[i].x, open);
    const cy = mix(layout.far[i].y, layout.near[i].y, open);
    const h = mix(layout.far[i].h, layout.near[i].h, open);
    const pixels = Math.round(h * zoom);
    if (pixels !== card.height) {
      card.height = pixels;
      card.el.style.height = `${pixels}px`;
    }
    card.el.style.transform =
      `translate3d(${x(cx) - layout.cardWidth / 2}px,${y(cy - h / 2)}px,0) rotate(${card.angle}deg) scale(${camera.z / zoom})`;
    if (!card.product) return;
    // products turn as they travel past, and come to rest facing you
    const still = tall || over || calm.matches;
    const off = still ? 0 : clamp((((cx - camera.x) * camera.z) / width + (((cy - camera.y) * camera.z) / height) * 0.8) * 1.15, -1.3, 1.3);
    const frame = Math.round(-off * 13) || 0;
    if (frame === card.frame || (frame && !drawFrame(card.product, card.id, frame))) return;
    card.frame = frame;
    card.el.classList.toggle('turning', frame !== 0);
  });

  const shown = over ? clamp(1 - (1 - camera.z) * 5, 0, 1) : clamp(1.15 - position.value * 1.5, 0, 1);
  const origin = layout.stops[0];
  start.style.transform = `translate3d(${x(origin.x) - width / 2}px,${y(origin.y) - height / 2}px,0) scale(${camera.z})`;
  start.style.opacity = String(shown);
  start.style.visibility = shown < 0.02 ? 'hidden' : 'visible';
}

/** Everything around the board, touched only when it changes: which controls show, and what they say. */
let labelled = '';
function label() {
  const at = Math.round(position.target);
  const key = `${over}|${at}`;
  if (key === labelled) return;
  labelled = key;
  const touring = !over && at > 0;
  home.classList.toggle('over', over);
  $('#over').classList.toggle('on', over);
  homeLink.style.opacity = over || touring ? '1' : '0';
  homeLink.tabIndex = over || touring ? 0 : -1;
  goButton.hidden = over || touring;
  const current: Record<string, boolean> = { '/projects': over, '/contact': !over && at === last };
  document.querySelectorAll<HTMLAnchorElement>('#nav nav a').forEach((link) => {
    link.setAttribute('aria-current', String(current[link.pathname] ?? false));
  });
  cards.forEach(({ el }, i) => el.classList.toggle('here', touring && i + 1 === at));
  $('#brief').inert = $('#done').inert = $('.pitch').inert = !(touring && at === last);

  steps.classList.toggle('on', touring);
  steps.inert = !touring;
  if (!touring) return;
  const labelOf = (i: number) => (i < 1 ? 'Start' : (cards[i - 1]?.label ?? ''));
  prev.lastElementChild!.textContent = labelOf(at - 1);
  steps.children[1].textContent = at < last ? `${at} of ${last - 1}` : 'Contact';
  next.firstElementChild!.textContent = labelOf(at + 1);
  next.style.visibility = at < last ? '' : 'hidden';
}

/* ---------- addresses ---------- */

const here = () => location.pathname.replace(/(.)\/$/, '$1');
let cameFrom = '';
let returning = false;

function route() {
  const path = here();
  active = ['/', '/projects', '/contact'].includes(path);
  home.inert = !active;
  if (!active) hidePeek();
  const card = cards.findIndex(({ id }) => cameFrom === `/work/${id}`) + 1;
  const back = card > 0 || (returning && cameFrom === '/about');
  returning = false;
  if (active && back && !over && stop > 0) {
    // a page opened mid-tour closes back to where the tour was, whichever address that was on;
    // a project closes to its own card, which may be a later one than it was opened from
    stop = card || stop;
    position.set(stop);
    land();
    Object.assign(camera, viewAt(stop));
    paint();
    wake();
  } else if (path === '/projects') pullBack();
  else if (path === '/contact') go(last);
  else if (path === '/') go(0);
  cameFrom = path;
}

export interface Spot { box: DOMRect; logo?: DOMRect; radius: number }

/** What pages need from the board. */
export const board = {
  /** Where a project's card is on screen right now, if it can be seen. */
  spot(id?: string): Spot | null {
    const card = cards.find((c) => c.id === id);
    if (!card) return null;
    const box = card.el.getBoundingClientRect();
    if (box.right < 0 || box.left > screen.width || box.bottom < 0 || box.top > screen.height) return null;
    const logo = card.el.querySelector('.logo')?.getBoundingClientRect();
    return { box, logo, radius: (20 * camera.z * CARD.width) / layout.cardWidth };
  },
  /** The address that shows the board as it was left. */
  get address() {
    return over ? '/projects' : '/';
  },
  /** The next page change goes back, rather than to somewhere new. */
  returning() { returning = true; },
  /** Returns the keyboard to whatever opened a project. */
  focus(id: string) {
    const link = over || stop > 0 ? `.plate[data-id="${id}"] .hit` : `#index [href="/work/${id}"]`;
    $(link).focus({ preventScroll: true });
  },
};

function resize() {
  // a phone keyboard opening is not a new screen
  const typing = document.activeElement?.matches('input, textarea, select');
  if (typing && home.clientWidth === screen.width) return;
  measure();
  land();
  wake();
}

/* ---------- start ---------- */

listen(home, $('#board'), {
  get target() { return position.target; },
  get stop() { return stop; },
  get over() { return over; },
  get tall() { return screen.tall; },
  get active() { return active; },
  moving,
  go,
  lean(to) { position.to(clamp(to, 0, last)); wake(); },
  overview() { if (here() === '/projects') pullBack(); else navigate('/projects'); },
  touched: hidePeek,
});
watchPeek(calm);

goButton.addEventListener('click', () => go(1));
prev.addEventListener('click', () => { if (!moving()) go(stop - 1); });
next.addEventListener('click', () => { if (!moving()) go(stop + 1); });
// the address you are already on should still move the board
home.addEventListener('click', (event) => {
  const link = (event.target as Element).closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || link.href !== location.href) return;
  event.preventDefault();
  route();
});
// tabbing to a card brings it into view
signs.addEventListener('focusin', (event) => {
  const target = event.target as Element;
  if (!over && target.matches('.hit:focus-visible')) go(cards.findIndex(({ el }) => el.contains(target)) + 1);
});

// on the overview, the loop on the enquiry card pulls straight into an arrow
const brief = $('.brief');
const pull = pullLine($<SVGSVGElement>('.lasso'), { width: 1000, height: 330, radius: 92, head: 62 }, calm);
brief.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') pull(0); });
brief.addEventListener('pointerleave', () => pull(1));
$('.hit', brief).addEventListener('focus', () => pull(0));
$('.hit', brief).addEventListener('blur', () => pull(1));

measure();
route();
land(); // the first page is already there when it appears
drawn = near!.marks[1];
if (here() === '/' && !calm.matches) {
  // the line draws itself out of the last letter of the name
  const pen = { reach: 0 };
  drawn = 0;
  intro = gsap.to(pen, {
    reach: 1,
    delay: 0.3,
    duration: 2.2,
    ease: 'power1.inOut',
    onUpdate: () => { drawn = pen.reach * near.marks[1]; },
    onComplete: () => { intro = null; },
  });
}
home.classList.add('ready');
wake();
document.fonts.ready.then(resize);
addEventListener('resize', resize);
document.addEventListener('astro:after-swap', route);
