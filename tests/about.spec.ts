import { expect, test, type Page } from '@playwright/test';
import { expectAt } from './helpers';

const about = (page: Page) => page.locator('main.about');
const scrollTo = (page: Page, selector: string, top: number) =>
  about(page).evaluate((el, [selector, top]) => {
    el.scrollTop += el.querySelector(selector)!.getBoundingClientRect().top - innerHeight * top;
  }, [selector, top] as const);

/** Scrolls through "How a project goes" and notes how many cards show on the way. */
async function followSteps(page: Page) {
  const counts: number[] = [];
  await scrollTo(page, '.way', 0.95);
  const distance = await page.locator('.way').evaluate((el) => (el as HTMLElement).offsetHeight);
  for (let i = 0; i < 9; i++) {
    counts.push(await page.locator('.track li.on').count());
    await about(page).evaluate((el, by) => { el.scrollTop += by; }, distance / 8);
    await page.waitForTimeout(700);
  }
  return counts;
}

async function expectStepsInTurn(page: Page) {
  const counts = await followSteps(page);
  expect(counts[0]).toBe(0);
  expect(counts).toEqual([...counts].sort());
  expect(new Set(counts).size).toBeGreaterThan(2); // one after another, not all at once
  await expect(page.locator('.track li.on')).toHaveCount(4);
}

test('the steps appear one by one as the line reaches them', async ({ page }) => {
  await page.goto('/about');
  await expectStepsInTurn(page);
});

test('About works the same on a second visit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/about');
  await about(page).getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page).toHaveURL('/projects');
  await expect(about(page)).toHaveCount(0);
  await page.locator('#nav').getByText('About').click();
  await expect(page.locator('h1')).toBeFocused();
  await expect(about(page)).toHaveCount(1);
  await expectStepsInTurn(page);
  await scrollTo(page, '.shelf', 0.1);
  await expect(page.locator('.shelf')).toHaveClass(/set/);
  expect(errors).toEqual([]);
});

test('questions open one at a time', async ({ page }) => {
  await page.goto('/about');
  const button = (name: string) => page.getByRole('button', { name });
  await expect(button('Do you really work alone?')).toHaveAttribute('aria-expanded', 'true');
  await button('Who owns the work?').click();
  await expect(page.locator('.qa button[aria-expanded="true"]')).toHaveText(['Who owns the work?']);
  await expect(page.getByText('You do, all of it')).toBeVisible();
  await expect(page.getByText('Yes. If a project needs')).toBeHidden();
  await button('Who owns the work?').click();
  await expect(page.locator('.qa button[aria-expanded="true"]')).toHaveCount(0);
});

test('things on the desk tell their story', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('button', { name: 'Masking tape' }).click();
  await expect(page.locator('.note h3')).toHaveText('Masking tape');
  await expect(page.locator('.note p')).toContainText('two days');
  await expect(page.locator('.photo [aria-pressed="true"]')).toHaveCount(1);
});

test('the shelf opens a project, and the last link opens the form', async ({ page }) => {
  await page.goto('/about');
  await scrollTo(page, '.shelf', 0.1);
  await expect(page.locator('.shelf')).toHaveClass(/done/);
  await page.locator('.row7 a').first().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/work/goose');
  await page.goBack();
  await expect(page).toHaveURL('/about');
  await expect(page.locator('main.page')).toHaveCount(1);
  await page.locator('.counter').click();
  await expect(page).toHaveURL('/contact');
  await expectAt(page, 'contact');
});

test('Escape returns to where the tour was, and the name goes to the start', async ({ page }) => {
  await page.goto('/');
  await page.locator('#go').click();
  await expectAt(page, 'gulp');
  await page.locator('#nav').getByText('About').click();
  await expect(page.locator('h1')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(about(page)).toHaveCount(0);
  await expectAt(page, 'gulp');
  await page.locator('#nav').getByText('About').click();
  await expect(page.locator('h1')).toBeFocused();
  await about(page).getByRole('link', { name: 'Remy Oko' }).click();
  await expect(page.locator('#go')).toBeVisible();
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('everything on About is already in place', async ({ page }) => {
    await page.goto('/about');
    await expect(page.locator('.track li.on')).toHaveCount(4);
    await expect(page.locator('.way')).not.toHaveClass(/stuck/);
    await expect(page.locator('.shelf')).not.toHaveClass(/wait/);
  });
});

test.describe('"How a project goes" moves one card at a time', () => {
  const shown = (page: Page) => page.locator('.track li.on').count();
  const position = (page: Page) => about(page).evaluate((el) => el.scrollTop);

  /** Close enough that the next scroll runs into the first card. */
  async function justBefore(page: Page, isMobile: boolean) {
    await (isMobile ? scrollTo(page, '.track', 0.75) : scrollTo(page, '.way', 0.3));
    await page.waitForTimeout(500);
  }

  /** One real scroll: a swipe on a phone, a burst of wheel movement elsewhere. Down is positive. */
  async function scrollOnce(page: Page, way: number, isMobile: boolean) {
    const { width, height } = page.viewportSize()!;
    if (isMobile) {
      const touch = await page.context().newCDPSession(page);
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: width / 2, y }] });
      const from = height * (way > 0 ? 0.8 : 0.3);
      await send('touchStart', from);
      for (let i = 1; i <= 10; i++) await send('touchMove', from - way * height * 0.05 * i);
      await send('touchEnd');
    } else {
      await page.mouse.move(width / 2, height / 2);
      for (let i = 0; i < 6; i++) await page.mouse.wheel(0, way * 100);
    }
    await page.waitForTimeout(1700);
  }

  test('down through the cards, on past them, and back', async ({ page, isMobile }) => {
    await page.goto('/about');
    await expect(page.locator('.way')).toHaveClass(/live/);
    await justBefore(page, isMobile);
    for (let card = 1; card <= 4; card++) {
      await scrollOnce(page, 1, isMobile);
      expect(await shown(page)).toBe(card);
      const at = await position(page);
      await page.waitForTimeout(300);
      expect(await position(page)).toBe(at); // at rest, not drifting on
    }
    const last = await position(page);
    await scrollOnce(page, 1, isMobile);
    expect(await position(page)).toBeGreaterThan(last + 100); // the page scrolls freely again

    await about(page).evaluate((el, y) => { el.scrollTop = y + 200; }, last);
    await page.waitForTimeout(500);
    for (const cards of [4, 3, 2, 1]) {
      await scrollOnce(page, -1, isMobile);
      expect(await shown(page)).toBe(cards);
    }
    const first = await position(page);
    await scrollOnce(page, -1, isMobile);
    expect(await position(page)).toBeLessThan(first - 100);
  });

  for (const [width, height] of [[1280, 560], [1366, 625], [1536, 730]]) {
    test(`holds still on a ${width} by ${height} laptop screen`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'laptops only');
      await page.setViewportSize({ width, height });
      await page.goto('/about');
      await expect(page.locator('.way')).toHaveClass(/live/);
      await justBefore(page, false);
      const heading = page.getByRole('heading', { name: 'How a project goes' });
      const tops: number[] = [];
      for (let card = 1; card <= 4; card++) {
        await scrollOnce(page, 1, false);
        expect(await shown(page)).toBe(card);
        tops.push(Math.round((await heading.boundingBox())!.y));
        await expect(page.locator('.track li').nth(card - 1)).toBeInViewport({ ratio: 0.99 });
      }
      expect(new Set(tops).size).toBe(1);
      expect(tops[0]).toBeGreaterThan(70); // clear of the menu
      const title = (await heading.boundingBox())!;
      const firstCard = (await page.locator('.track li').first().boundingBox())!;
      expect(firstCard.y - title.y - title.height).toBeGreaterThan(40);
    });
  }

  test('the bright line travels to each card and rests there', async ({ page, isMobile }) => {
    await page.goto('/about');
    await expect(page.locator('.way')).toHaveClass(/live/);
    await justBefore(page, isMobile);
    // every length the bright line has while it moves, from 0 to 1
    await page.evaluate(() => {
      const run = document.querySelector<SVGPathElement>('.track .run')!;
      const seen: number[] = [];
      Object.assign(window, { seen });
      new MutationObserver(() => seen.push(1 - parseFloat(run.style.strokeDashoffset))).observe(run, { attributeFilter: ['style'] });
    });
    for (let card = 0; card < 3; card++) {
      await scrollOnce(page, 1, isMobile);
      const { behind, between } = await page.evaluate((card) => {
        const run = document.querySelector<SVGPathElement>('.track .run')!;
        const drawn = 1 - parseFloat(run.style.strokeDashoffset);
        const tip = run.getPointAtLength(run.getTotalLength() * drawn);
        const { x, y } = new DOMPoint(tip.x, tip.y).matrixTransform(run.getScreenCTM()!);
        const box = document.querySelectorAll('.track li')[card].getBoundingClientRect();
        const seen = (window as unknown as { seen: number[] }).seen.splice(0);
        return {
          behind: x > box.left && x < box.right && y > box.top && y < box.bottom,
          between: new Set(seen.map((length) => length.toFixed(3))).size,
        };
      }, card);
      expect(behind).toBe(true);
      expect(between).toBeGreaterThan(5); // it moves there; it doesn't jump
    }
  });

  test('arrow keys do the same', async ({ page, isMobile }) => {
    await page.goto('/about');
    await expect(page.locator('h1')).toBeFocused();
    await justBefore(page, isMobile);
    await page.keyboard.press('PageDown'); // runs into the first card and stops there
    await page.waitForTimeout(1600);
    for (const cards of [1, 2, 3, 4]) {
      expect(await shown(page)).toBe(cards);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(1600);
    }
  });
});
