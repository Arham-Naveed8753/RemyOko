// A photo that trails the pointer along the project list on the start page.
import { gsap } from 'gsap';
import { clamp } from '../math';

const box = document.querySelector<HTMLElement>('#peek')!;
const picture = box.querySelector('img')!;
const list = document.querySelector<HTMLElement>('#index')!;
const side = document.querySelector<HTMLElement>('.side')!;

let shown = '';
let x = 0;
let y = 0;
let toX = 0;
let toY = 0;

function trail(_time: number, delta: number) {
  const follow = 1 - 0.84 ** (delta / (1000 / 60));
  x += (toX - x) * follow;
  y += (toY - y) * follow;
  box.style.transform = `translate3d(${x}px,${y}px,0) rotate(${clamp((toX - x) * 0.06, -7, 7)}deg)`;
  if (!shown && Math.abs(toX - x) < 0.5) gsap.ticker.remove(trail);
}

export function hidePeek() {
  shown = '';
  box.classList.remove('on');
}

export function watchPeek(calm: MediaQueryList) {
  list.addEventListener('pointermove', (event) => {
    const link = (event.target as Element).closest('a');
    if (!link || event.pointerType === 'touch' || event.buttons) return;
    toX = Math.min(event.clientX, side.getBoundingClientRect().left + 12);
    toY = clamp(event.clientY, 120, innerHeight - 120);
    if (!shown || calm.matches) [x, y] = [toX, toY];
    const id = link.pathname.split('/').pop()!;
    if (id === shown) return;
    shown = id;
    picture.src = `/img/${id}_1.webp`;
    box.classList.add('on');
    gsap.ticker.add(trail);
  });
  list.addEventListener('pointerleave', hidePeek);
}
