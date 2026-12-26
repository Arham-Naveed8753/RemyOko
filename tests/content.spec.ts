import { expect, test } from '@playwright/test';

const names = ['Gulp', 'Night Bus', 'Loafers', 'Softserve', 'Goose Chase', 'Tall Order', 'Pickle'];
const ids = ['gulp', 'nightbus', 'loafers', 'softserve', 'goose', 'tallorder', 'pickle'];
const fonts = ['archivo', 'barlow-condensed', 'bodoni-moda', 'familjen-grotesk', 'gloock', 'league-gothic', 'onest', 'unbounded'];

test('lists all seven projects in order, with their pictures', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#index b')).toHaveText(names);
  await expect(page.locator('.plate svg.logo path')).toHaveCount(7);
  for (const img of await page.locator('.plate img').all()) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  }
});

test('uses the site typeface and the contact address', async ({ page }) => {
  await page.goto('/contact');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Familjen Grotesk') && f.status === 'loaded'))).toBe(true);
  await expect(page.locator('.pitch a')).toHaveAttribute('href', 'mailto:arhamnaveed8753@gmail.com');
});

test('every project image and font is served', async ({ request }) => {
  const files = [
    '/img/desk.webp',
    ...fonts.map((f) => `/fonts/${f}.woff2`),
    ...ids.flatMap((id) => [`card_${id}`, `${id}_1`, `${id}_2`, `${id}_3`, `turn_${id}_0`, `turn_${id}_1`, `turn_${id}_2`].map((f) => `/img/${f}.webp`)),
  ];
  const results = await Promise.all(files.map(async (f) => [f, (await request.get(f)).status()]));
  expect(results.filter(([, status]) => status !== 200)).toEqual([]);
});

test('every page has a tab icon, and it survives changing page', async ({ page, request }) => {
  await page.goto('/');
  const icons = page.locator('link[rel="icon"], link[rel="apple-touch-icon"]');
  await expect(icons).toHaveCount(3);
  for (const icon of await icons.all()) {
    const response = await request.get((await icon.getAttribute('href'))!);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/');
  }
  await page.locator('#nav').getByText('About').click();
  await expect(page).toHaveURL('/about');
  await expect(icons).toHaveCount(3);
});
