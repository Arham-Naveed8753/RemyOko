import { expect, test, type Page } from '@playwright/test';
import { expectAt } from './helpers';

const pages = (page: Page) => page.locator('main.page'); // two for a moment, while one opens over the other

/** The page has finished opening: it is the only one, unclipped, and holds the keyboard. */
async function expectOpen(page: Page, id: string) {
  await expect(page).toHaveURL(`/work/${id}`);
  await expect(page.locator('main.page:not([inert])')).toHaveAttribute('data-project', id);
  await expect(pages(page)).toHaveCount(1);
  await expect(page.locator('h1')).toBeFocused();
  await expect(pages(page)).toHaveCSS('clip-path', 'none');
  await expect(page.locator('#home')).toHaveJSProperty('inert', true);
}

async function expectClosed(page: Page) {
  await expect(pages(page)).toHaveCount(0);
  await expect(page.locator('#home')).toHaveJSProperty('inert', false);
}

async function openSecondCard(page: Page) {
  await page.goto('/');
  await page.locator('#go').click();
  await expectAt(page, 'gulp');
  await page.locator('#next').click();
  await expectAt(page, 'nightbus');
  await page.locator('.plate.here .hit').click();
  await expectOpen(page, 'nightbus');
}

const ways: Record<string, (page: Page) => Promise<unknown>> = {
  'the Back link': (page) => page.getByRole('link', { name: 'Back' }).click(),
  Escape: (page) => page.keyboard.press('Escape'),
  'browser Back': (page) => page.goBack(),
};
for (const [name, leave] of Object.entries(ways)) {
  test(`a project opens from its card, and ${name} returns to it`, async ({ page }) => {
    await openSecondCard(page);
    await leave(page);
    await expectClosed(page);
    await expect(page).toHaveURL('/');
    await expectAt(page, 'nightbus');
    await expect(page.locator('.plate.here .hit')).toBeFocused();
  });
}

test('the last section opens the next project, and closing lands on that one', async ({ page }) => {
  await openSecondCard(page);
  await page.locator('.next').click();
  await expectOpen(page, 'loafers');
  expect(await pages(page).evaluate((el) => el.scrollTop)).toBe(0);
  await page.getByRole('link', { name: 'Next: Softserve' }).click();
  await expectOpen(page, 'softserve');
  await page.keyboard.press('Escape');
  await expectClosed(page);
  await expectAt(page, 'softserve');
});

test('browser Back and Forward move between projects', async ({ page }) => {
  await page.goto('/projects');
  await page.locator('.plate[data-id="goose"] .hit').click();
  await expectOpen(page, 'goose');
  await page.getByRole('link', { name: 'Next: Tall Order' }).click();
  await expectOpen(page, 'tallorder');
  await page.goBack();
  await expectOpen(page, 'goose');
  await page.goForward();
  await expectOpen(page, 'tallorder');
  await page.getByRole('link', { name: 'Back' }).click();
  await expectClosed(page);
  await expect(page).toHaveURL('/projects');
  await expect(page.locator('#home')).toHaveClass(/over/);
});

test('a project opened by its own address closes to the start page', async ({ page }) => {
  await page.goto('/work/gulp');
  await expect(page.locator('h1')).toBeFocused();
  await page.keyboard.press('Escape');
  await expectClosed(page);
  await expect(page).toHaveURL('/');
  await expect(page.locator('#go')).toBeVisible();
});

test('changing your mind while a page is opening leaves nothing behind', async ({ page }) => {
  await page.goto('/projects');
  for (let i = 0; i < 3; i++) {
    await page.locator('.plate[data-id="pickle"] .hit').click();
    await expect(page).toHaveURL('/work/pickle');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/projects');
  }
  await expectClosed(page);
});

test('the scroll line fills up, also on the second page visited', async ({ page }) => {
  await page.goto('/work/gulp');
  await page.getByRole('link', { name: /^Next: / }).click();
  await expectOpen(page, 'nightbus');
  await pages(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect
    .poll(() => page.locator('.thread').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a))
    .toBeCloseTo(1, 2);
});

test('the kit works: construction lines, copying a colour, trying the typeface', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/work/gulp');
  await page.getByRole('button', { name: 'Show construction' }).click();
  await expect(page.getByRole('button', { name: 'Hide construction' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mark')).toHaveClass(/lines/);

  await page.locator('[data-colour="#F6C9BE"]').click();
  await expect(page.locator('#toast')).toHaveText('#F6C9BE copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('#F6C9BE');

  const words = page.getByLabel('Try the typeface');
  await words.fill('White peach');
  await expect(words).toHaveValue('White peach');
  await expect(words).toHaveCSS('font-family', /Unbounded/);
});

test('the product turns with the arrow keys and by dragging', async ({ page }) => {
  await page.goto('/work/gulp');
  const canvas = page.locator('canvas.turn');
  const picture = () => canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await canvas.scrollIntoViewIfNeeded();
  await page.waitForTimeout(4500); // frames load, then one full turn
  const front = await picture();
  await canvas.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  const turned = await picture();
  expect(turned).not.toBe(front);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  expect(await picture()).not.toBe(turned);
});
