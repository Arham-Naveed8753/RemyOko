// What moves on a project page: photos, progress line, turntable, and the small tools in the kit.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { calm } from './motion';
import { turntable } from './turntable';

gsap.registerPlugin(ScrollTrigger);

let toastTimer = 0;
function say(toast: HTMLElement, text: string) {
  toast.textContent = text;
  toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('on'), 1700);
}

function setUp(page: HTMLElement) {
  const scroller = page;
  gsap.to(page.querySelector('.thread'), { scaleX: 1, ease: 'none', scrollTrigger: { scroller, start: 0, end: 'max', scrub: true } });

  // photos drift a little slower than the page
  if (!calm.matches) {
    page.querySelectorAll('[data-drift]').forEach((photo) => {
      gsap.fromTo(photo, { yPercent: -5, scale: 1.11 }, {
        yPercent: 5,
        ease: 'none',
        scrollTrigger: { trigger: photo.parentElement, scroller, start: 'center 150%', end: 'center -50%', scrub: true },
      });
    });
  }

  const canvas = page.querySelector<HTMLCanvasElement>('canvas.turn')!;
  const arrive = turntable(canvas, canvas.dataset.product!);
  ScrollTrigger.create({ trigger: canvas.parentElement, scroller, start: 'top 55%', once: true, onEnter: arrive });

  const mark = page.querySelector('.mark')!;
  const construction = mark.querySelector('button')!;
  construction.addEventListener('click', () => {
    const on = mark.classList.toggle('lines');
    construction.setAttribute('aria-pressed', String(on));
    construction.textContent = on ? 'Hide construction' : 'Show construction';
  });

  const toast = page.querySelector<HTMLElement>('#toast')!;
  page.querySelectorAll<HTMLButtonElement>('[data-colour]').forEach((button) => {
    const hex = button.dataset.colour!;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(hex);
        say(toast, `${hex} copied`);
      } catch {
        say(toast, hex); // no clipboard access: show it so it can be typed
      }
    });
  });
}

document.addEventListener('astro:page-load', () => {
  const page = document.querySelector<HTMLElement>('main[data-project]:not([inert])');
  if (page) setUp(page);
});
document.addEventListener('astro:before-swap', () => ScrollTrigger.getAll().forEach((trigger) => trigger.kill()));
