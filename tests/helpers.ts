import { expect, type Page } from '@playwright/test';

/** Waits until a card has arrived in the middle of the screen. Cards rest a few pixels above it. */
export async function expectAt(page: Page, id: string) {
  await expect(page.locator('.plate.here')).toHaveAttribute('data-id', id);
  await expect
    .poll(() => page.locator('.plate.here').evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return Math.hypot(left + width / 2 - innerWidth / 2, top + height / 2 - innerHeight / 2);
    }))
    .toBeLessThan(12);
}
