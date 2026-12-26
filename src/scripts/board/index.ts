// The board. It is kept across page changes, so this runs once per visit.
import { clamp } from '../math';
import { CARD, layOut, type Layout, type Screen } from './camera';
import { drawBoard, type Stretch } from './draw';
import { drawThread, type Thread } from './thread';

const $ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!;

const home = $('#home');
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
const cards = [...document.querySelectorAll<HTMLElement>('.plate')];
const last = cards.length; // stop 0 is the start page, stop n is card n
const pegColour = getComputedStyle(document.documentElement).getPropertyValue('--peg-hole');

let stop = 0;
let over = false; // pulled back to show every card
let screen: Screen;
let layout: Layout;
let near: Thread;
let far: Thread;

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

function paint() {
  const { width, height, tall } = screen;
  const camera = over ? layout.overview : layout.stops[stop];
  const { points, marks } = over ? far : near;
  const all = points.length - 1;
  const stretches: Stretch[] = over
    ? [{ from: tall ? marks[1] : 0, to: all, alpha: 1 }]
    : [
        // from the first card on, the line ahead shows faintly
        { from: 0, to: stop > 0 ? all : 0, alpha: 0.4 },
        { from: 0, to: Math.min(all, marks[Math.max(1, stop)]), alpha: 1 },
      ];
  drawBoard(ctx, screen, canvas.width / width, camera, pegColour, points, stretches);

  const zoom = layout.cardWidth / CARD.width;
  const x = (v: number) => (v - camera.x) * camera.z + width / 2;
  const y = (v: number) => (v - camera.y) * camera.z + height / 2;
  (over ? layout.far : layout.near).forEach((place, i) => {
    cards[i].style.height = `${Math.round(place.h * zoom)}px`;
    cards[i].style.transform =
      `translate3d(${x(place.x) - layout.cardWidth / 2}px,${y(place.y - place.h / 2)}px,0) scale(${camera.z / zoom})`;
  });

  const atStart = !over && stop === 0;
  start.style.transform = 'none';
  start.style.visibility = atStart ? 'visible' : 'hidden';
}

/** Everything around the board: which controls show, and what they say. */
function label() {
  const touring = !over && stop > 0;
  home.classList.toggle('over', over);
  $('#over').classList.toggle('on', over);
  homeLink.style.opacity = over || touring ? '1' : '0';
  homeLink.tabIndex = over || touring ? 0 : -1;
  goButton.hidden = over || touring;
  const current: Record<string, boolean> = { '/projects': over, '/contact': !over && stop === last };
  document.querySelectorAll<HTMLAnchorElement>('#nav nav a').forEach((link) => {
    link.setAttribute('aria-current', String(current[link.pathname] ?? false));
  });
  cards.forEach((card, i) => card.classList.toggle('here', touring && i + 1 === stop));
  $('#brief').inert = $('.pitch').inert = !(touring && stop === last);

  steps.classList.toggle('on', touring);
  steps.inert = !touring;
  if (!touring) return;
  const nameOf = (i: number) => (i < 1 ? 'Start' : (cards[i - 1]?.dataset.name ?? ''));
  prev.lastElementChild!.textContent = nameOf(stop - 1);
  steps.children[1].textContent = stop < last ? `${stop} of ${last - 1}` : 'Contact';
  next.firstElementChild!.textContent = nameOf(stop + 1);
  next.style.visibility = stop < last ? '' : 'hidden';
}

function show(view: number | 'all') {
  over = view === 'all';
  stop = view === 'all' ? 0 : clamp(view, 0, last);
  paint();
  label();
}

let cameFrom = '';

function route() {
  const path = location.pathname.replace(/(.)\/$/, '$1');
  const onBoard = ['/', '/projects', '/contact'].includes(path);
  home.inert = !onBoard;
  if (path === '/projects') show('all');
  else if (path === '/contact') show(last);
  else if (path === '/') {
    // leaving a project mid-tour goes back to its card, not to the start
    const card = cards.findIndex((c) => cameFrom === `/work/${c.dataset.id}`) + 1;
    show(stop > 0 && card > 0 ? card : 0);
  }
  cameFrom = path;
}

function resize() {
  // a phone keyboard opening is not a new screen
  const typing = document.activeElement?.matches('input, textarea, select');
  if (typing && screen && home.clientWidth === screen.width) return;
  measure();
  paint();
}

goButton.addEventListener('click', () => show(1));
prev.addEventListener('click', () => show(stop - 1));
next.addEventListener('click', () => show(stop + 1));
// the address you are already on should still move the board
home.addEventListener('click', (event) => {
  const link = (event.target as Element).closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || link.href !== location.href) return;
  event.preventDefault();
  route();
});
addEventListener('resize', resize);

measure();
show(0);
home.classList.add('ready');
document.fonts.ready.then(resize);
document.addEventListener('astro:page-load', route);
route();
