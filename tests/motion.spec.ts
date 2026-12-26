import { expect, test, type Page } from '@playwright/test';
import { expectAt } from './helpers';

const settle = (page: Page) => page.waitForTimeout(1500); // long enough for an unwanted second move to show

/**
 * Sends wheel events from inside the page. Each carries the time it was due, as real ones carry the time
 * the device sent them, so a slow computer doesn't add pauses that weren't there.
 * stallAt freezes the page for a moment before that event.
 */
const wheel = (page: Page, deltas: number[], every: number, stallAt = -1) =>
  page.evaluate(async ([deltas, every, stallAt]) => {
    const board = document.querySelector('#board')!;
    const began = performance.now();
    for (const [i, deltaY] of deltas.entries()) {
      const due = began + i * every;
      while (performance.now() < due) await new Promise((done) => setTimeout(done, 1));
      if (i === stallAt) while (performance.now() < due + 250);
      const event = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true });
      Object.defineProperty(event, 'timeStamp', { value: due });
      board.dispatchEvent(event);
    }
  }, [deltas, every, stallAt] as const);

/** A hard trackpad fling: a quick push, then well over a second of fading events. */
const fling = [30, 90, 160, 200];
while (fling[fling.length - 1] > 1) fling.push(fling[fling.length - 1] * 0.94);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#home')).toHaveClass(/ready/);
});

test('one hard trackpad fling moves one card', async ({ page }) => {
  await wheel(page, fling, 16);
  await settle(page);
  await expectAt(page, 'gulp');
});

test('a fling still moves one card when the page freezes for a moment', async ({ page }) => {
  await wheel(page, fling, 16, 70);
  await settle(page);
  await expectAt(page, 'gulp');
});

test('two separate flings move two cards', async ({ page }) => {
  await wheel(page, fling, 16);
  await page.waitForTimeout(400);
  await wheel(page, fling, 16);
  await settle(page);
  await expectAt(page, 'nightbus');
});

test('12 fast wheel notches move one card', async ({ page }) => {
  await wheel(page, Array(12).fill(100), 40);
  await settle(page);
  await expectAt(page, 'gulp');
});

test('six quick arrow presses move one card', async ({ page }) => {
  await page.evaluate(async () => {
    for (let i = 0; i < 6; i++) {
      dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
      await new Promise((done) => setTimeout(done, 90));
    }
  });
  await settle(page);
  await expectAt(page, 'gulp');
});

test('a long swipe moves one card and does not open it', async ({ page, isMobile }) => {
  const { width, height } = page.viewportSize()!;
  const y = height * 0.6;
  const at = (i: number) => width * (0.95 - 0.09 * i);
  if (isMobile) {
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    await send('touchStart', at(0));
    for (let i = 1; i <= 10; i++) await send('touchMove', at(i));
    await send('touchEnd');
  } else {
    await page.mouse.move(at(0), y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(at(i), y);
    await page.mouse.up();
  }
  await settle(page);
  await expectAt(page, 'gulp');
  await expect(page).toHaveURL('/');
});

test('keys: Escape shows every project, Home and End go to the ends', async ({ page }) => {
  await page.keyboard.press('End');
  await expectAt(page, 'contact');
  await page.keyboard.press('Home');
  await expect(page.locator('#go')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/projects');
  await expect(page.locator('#over')).toHaveClass('on');
});

test('a card opens from the overview', async ({ page }) => {
  await page.goto('/projects');
  await page.locator('.plate[data-id="tallorder"] .hit').click();
  await expect(page).toHaveURL('/work/tallorder');
});

test('turning frames wait until a card has stopped, and at most the two nearest load', async ({ page, isMobile }) => {
  const loaded: string[] = [];
  page.on('request', (r) => { if (r.url().includes('turn_')) loaded.push(r.url().match(/turn_([a-z]+)/)![1]); });
  await page.locator('#go').click();
  await page.waitForTimeout(500);
  expect(loaded).toEqual([]); // still travelling
  await expectAt(page, 'gulp');
  await expect.poll(() => [...new Set(loaded)].sort()).toEqual(isMobile ? [] : ['gulp', 'nightbus']);
});

test('the loop stops when nothing moves', async ({ page }) => {
  await page.locator('#go').click();
  await page.waitForTimeout(4000);
  const changes = await page.evaluate(async () => {
    let count = 0;
    const watch = new MutationObserver((list) => { count += list.length; });
    watch.observe(document.querySelector('#signs')!, { attributes: true, subtree: true });
    await new Promise((done) => setTimeout(done, 500));
    return count;
  });
  expect(changes).toBe(0);
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the board lands on the next card at once', async ({ page }) => {
    await page.locator('#go').click();
    await page.waitForTimeout(100);
    const off = await page.locator('.plate.here').evaluate((el) => {
      const { left, width } = el.getBoundingClientRect();
      return Math.abs(left + width / 2 - innerWidth / 2);
    });
    expect(off).toBeLessThan(2);
  });
});
