import { expect, test, type Page } from '@playwright/test';
import { expectAt } from './helpers';

const about = (page: Page) => page.locator('main.about');
const scrollTo = (page: Page, selector: string, top: number) =>
  about(page).evaluate((el, [selector, top]) => {
    el.scrollTop += el.querySelector(selector)!.getBoundingClientRect().top - innerHeight * top;
  }, [selector, top] as const);

/** Brings "How a project goes" into view and notes the order its cards appear in. */
async function expectStepsInTurn(page: Page, isMobile: boolean) {
  await expect(page.locator('.way')).toHaveClass(/live/);
  await expect(page.locator('.track li.on')).toHaveCount(0);
  await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.track li')];
    const order: number[] = [];
    Object.assign(window, { order });
    const watch = new MutationObserver((changes) => changes.forEach(({ target }) => order.push(cards.indexOf(target as Element))));
    cards.forEach((card) => watch.observe(card, { attributeFilter: ['class'] }));
  });
  if (isMobile) {
    // stacked cards wait until you reach them
    for (let card = 0; card < 4; card++) {
      await scrollTo(page, `.track li:nth-child(${card + 1})`, 0.5);
      await expect(page.locator('.track li').nth(card)).toHaveClass(/on/);
    }
  } else await scrollTo(page, '.track', 0.3);
  await expect(page.locator('.track li.on')).toHaveCount(4);
  expect(await page.evaluate(() => (window as unknown as { order: number[] }).order)).toEqual([0, 1, 2, 3]);
  // the bright line ends up complete
  await expect.poll(() => page.locator('.track .run').evaluate((el) => parseFloat(getComputedStyle(el).strokeDashoffset))).toBe(0);
}

test('the steps appear one by one as the line reaches them', async ({ page, isMobile }) => {
  await page.goto('/about');
  await expectStepsInTurn(page, isMobile);
});

test('About works the same on a second visit', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/about');
  await about(page).getByRole('link', { name: 'Projects', exact: true }).click();
  await expect(page).toHaveURL('/projects');
  await expect(about(page)).toHaveCount(0);
  await page.locator('#nav').getByText('About').click();
  await expect(page.locator('h1')).toBeFocused();
  await expect(about(page)).toHaveCount(1);
  await expectStepsInTurn(page, isMobile);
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
    await expect(page.locator('.shelf')).not.toHaveClass(/wait/);
  });
});

test('steady scrolling is never held up, and only a moving mouse lights the shelf', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await page.setViewportSize({ width: 1366, height: 625 });
  await page.goto('/about');
  await expect(page.locator('.way')).toHaveClass(/live/);
  await scrollTo(page, '.way', 0.9);
  await page.mouse.move(683, 400);
  const position = () => about(page).evaluate((el) => el.scrollTop);
  const from = await position();
  let lit = false;
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, 50);
    await page.waitForTimeout(30);
    lit ||= await page.locator('.shelf').evaluate((el) => el.classList.contains('lit'));
  }
  await expect.poll(position).toBeGreaterThan(from + 1950); // all 2,000 of it
  expect(lit).toBe(false);

  await scrollTo(page, '.shelf', 0.1);
  await expect(page.locator('.shelf')).toHaveClass(/done/);
  await page.locator('.row7 a').nth(2).hover();
  await page.mouse.move(690, 380);
  await expect(page.locator('.shelf')).toHaveClass(/lit/);
});

test('the "How a project goes" heading has room on every screen', async ({ page, isMobile }) => {
  await page.goto('/about');
  for (const [width, height] of isMobile ? [[360, 740], [390, 844], [820, 1180]] : [[1024, 585], [1280, 585], [1366, 625], [1536, 730], [1920, 950]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => {
      const heading = document.querySelector('#h-way') as HTMLElement;
      return (document.querySelector('.track') as HTMLElement).offsetTop - heading.offsetTop - heading.offsetHeight;
    })).toBeGreaterThan(50);
    expect(await about(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  }
});
