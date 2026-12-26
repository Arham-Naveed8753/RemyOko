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
