import { expect, test, type Page } from '@playwright/test';
import { expectAt } from './helpers';

const cards = ['gulp', 'nightbus', 'loafers', 'softserve', 'goose', 'tallorder', 'pickle', 'contact'];
const here = (page: Page) => page.locator('.plate.here');

const addresses = [
  { path: '/', title: 'Remy Oko portfolio', h1: 'Remy Oko, independent brand designer' },
  { path: '/projects', title: 'Projects by Remy Oko', h1: 'Projects' },
  { path: '/contact', title: 'Contact Remy Oko', h1: 'Contact Remy Oko' },
  { path: '/about', title: 'About Remy Oko', h1: 'Hello, I’m Remy.' },
  { path: '/work/gulp', title: 'Gulp, by Remy Oko', h1: 'Gulp' },
];

for (const { path, title, h1 } of addresses) {
  test(`${path} opens directly, with one h1`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(path);
    await expect(page.locator('#home')).toHaveClass(/ready/);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveAccessibleName(h1);
    expect(errors).toEqual([]);
  });
}

test('the line can be followed to every card and back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Follow the line' }).click();
  for (const [i, id] of cards.entries()) {
    await expectAt(page, id);
    await expect(page.locator('#steps > span')).toHaveText(i < 7 ? `${i + 1} of 7` : 'Contact');
    if (i < 7) await page.locator('#next').click();
  }
  await expect(page.locator('#next')).toBeHidden();
  await page.locator('#prev').click();
  await expect(here(page)).toHaveAttribute('data-id', 'pickle');
});

test('projects shows all eight cards at once', async ({ page }) => {
  await page.goto('/projects');
  for (const id of cards) await expect(page.locator(`.plate[data-id="${id}"]`)).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator('#nav [aria-current="true"]')).toHaveText('Projects');
});

test('the board and its canvas survive page changes', async ({ page }) => {
  await page.goto('/');
  await page.locator('#pegs').evaluate((el) => ((el as HTMLElement).dataset.kept = 'yes'));
  await page.locator('#nav').getByText('Projects').click();
  await expect(page).toHaveURL('/projects');
  await page.locator('#nav').getByText('Contact').click();
  await expect(page).toHaveURL('/contact');
  await expect(here(page)).toHaveAttribute('data-id', 'contact');
  await page.locator('#nav').getByText('About').click();
  await expect(page.locator('h1')).toHaveAccessibleName('Hello, I’m Remy.');
  await expect(page.locator('#pegs')).toHaveAttribute('data-kept', 'yes');
  const painted = await page.locator('#pegs').evaluate((el) => {
    const c = el as HTMLCanvasElement;
    return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0);
  });
  expect(painted).toBe(true);
});

test('leaving a project mid-tour returns to its card, and the name returns to the start', async ({ page }) => {
  await page.goto('/');
  await page.locator('#go').click();
  await expectAt(page, 'gulp');
  await page.locator('#next').click();
  await expectAt(page, 'nightbus');
  await here(page).locator('.hit').click();
  await expect(page).toHaveURL('/work/nightbus');
  await page.goBack();
  await expect(here(page)).toHaveAttribute('data-id', 'nightbus');
  await page.locator('#home-link').click(); // already on this address
  await expect(page.locator('#go')).toBeVisible();
  await expect(here(page)).toHaveCount(0);
});

test('a project opens from the start page before any scrolling', async ({ page }) => {
  await page.goto('/');
  await page.locator('#index').getByText('Pickle').click();
  await expect(page).toHaveURL('/work/pickle');
  await expect(page.locator('h1')).toHaveAccessibleName('Pickle');
});

test('the Projects heading keeps clear of the cards on laptop screens', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have their own layout');
  for (const [width, height] of [[1280, 585], [1366, 625], [1440, 780], [1536, 730]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/projects');
    const gap = () => page.evaluate(() => {
      const text = document.createRange();
      text.selectNodeContents(document.querySelector('#over')!);
      const cards = [...document.querySelectorAll('.plate')].map((card) => card.getBoundingClientRect().top);
      return Math.min(...cards) - text.getBoundingClientRect().bottom;
    });
    await expect.poll(gap).toBeGreaterThan(30);
  }
});

test('on a phone, cards never change shape in view', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'laptop cards keep one shape');
  await page.goto('/projects');
  await expect(page.locator('#over')).toHaveClass(/on/);
  await page.waitForTimeout(500);
  // notes how visible the board is whenever a card changes height
  await page.evaluate(() => {
    const board = document.querySelector('#board')!;
    const card = document.querySelector<HTMLElement>('.plate')!;
    const seen: number[] = [];
    Object.assign(window, { seen });
    let height = card.style.height;
    new MutationObserver(() => {
      if (card.style.height === height) return;
      height = card.style.height;
      seen.push(Number(getComputedStyle(board).opacity));
    }).observe(card, { attributeFilter: ['style'] });
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  await page.locator('.plate[data-id="contact"] .hit').tap();
  await expectAt(page, 'contact');
  await expect(page.locator('#board')).toHaveCSS('opacity', '1');
  await page.locator('#nav').getByText('Projects').tap();
  await expect(page.locator('#over')).toHaveClass(/on/);
  await expect(page.locator('#board')).toHaveCSS('opacity', '1');
  expect(await seen()).toEqual([0, 0]); // once each way, while nothing shows

  // changing your mind halfway still ends in the right place
  await page.locator('.plate[data-id="contact"] .hit').tap();
  await page.locator('#nav').getByText('Projects').tap();
  await page.locator('#nav').getByText('Contact').tap();
  await expectAt(page, 'contact');
  await expect(page.locator('#board')).toHaveCSS('opacity', '1');
  await expect(page.locator('#board')).toHaveCSS('transform', 'none');
});
