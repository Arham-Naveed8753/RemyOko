import { gsap } from 'gsap';
import { CustomEase } from 'gsap/CustomEase';

gsap.registerPlugin(CustomEase);

/** The design's own easings, written as in CSS: cubic-bezier(x1, y1, x2, y2). */
const bezier = (id: string, points: string) => CustomEase.create(id, points);
export const curves = {
  open: bezier('open', '.7,0,.15,1'),
  close: bezier('close', '.6,0,.1,1'),
  drop: bezier('drop', '.6,0,.2,1'),
  sheet: bezier('sheet', '.65,0,.2,1'),
  flood: bezier('flood', '.45,0,.15,1'),
  out: bezier('out', '.2,.8,.2,1'),
};

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

const PULL = 4.9; // how hard the spring pulls; critically damped, so it never overshoots from rest
const LENGTH = 2; // seconds until it is indistinguishable from still

/**
 * Moves one number to a target like a heavy card settling on its peg: it eases in from rest,
 * and keeps the speed it already has when the target changes on the way.
 */
export class Spring {
  private tween: gsap.core.Tween | null = null;
  private away = 0; // distance from the target when the tween began
  private push = 0;

  constructor(public value = 0, public target = value) {}

  get resting() {
    return this.value === this.target;
  }

  to(target: number) {
    if (target === this.target && this.tween) return;
    const speed = this.speed();
    this.tween?.kill();
    this.tween = null;
    this.target = target;
    this.away = this.value - target;
    if (calm.matches || Math.abs(this.away) < 1e-4) {
      this.value = target;
      return;
    }
    this.push = speed + PULL * this.away;
    const { away, push } = this;
    this.tween = gsap.to(this, {
      value: target,
      duration: LENGTH,
      ease: (progress) => {
        const t = progress * LENGTH;
        return progress === 1 ? 1 : 1 - ((away + push * t) * Math.exp(-PULL * t)) / away;
      },
      onComplete: () => {
        this.value = target; // exactly, without rounding
        this.tween = null;
      },
    });
  }

  /** Goes there at once. */
  set(value: number) {
    this.tween?.kill();
    this.tween = null;
    this.value = this.target = value;
  }

  private speed() {
    if (!this.tween) return 0;
    const t = this.tween.time();
    return (this.push - PULL * (this.away + this.push * t)) * Math.exp(-PULL * t);
  }
}
