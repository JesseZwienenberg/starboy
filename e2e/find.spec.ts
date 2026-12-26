import { expect, test } from '@playwright/test';
import { data } from '../src/app/rules.ts';
import { player, watchErrors } from './play.ts';

interface Eyes { starboy: { where(star: string): { x: number; y: number } | undefined } }

test('a star right below the search field can be tapped', async ({ page }) => {
  test.setTimeout(180_000);
  const noErrors = watchErrors(page);
  const { at, tap, settled } = player(page);
  await page.goto('./');
  await tap('skip-opening');
  await tap('starter-first-strike');
  await tap('open-find');
  await expect(at('found')).toBeVisible();

  const stars = data.catalog.sky.stars.filter(({ kind }) => kind === 'big').map(({ id }) => id);
  const where = (id: string) => page.evaluate((star) => (window as unknown as Eyes).starboy.where(star), id);
  const places = async () => (await Promise.all(stars.map(async (id) => ({ id, at: await where(id) })))).flatMap((one) => (one.at ? [{ id: one.id, ...one.at }] : []));
  // At the lower edge of the search field. Closer to the filters, Chromium gives the tap to the filter.
  const row = await at('find').evaluate((element) => element.getBoundingClientRect().bottom - 14);
  await settled(stars[0]!);
  const star = (await places()).filter(({ x, y }) => x > 60 && x < 330 && y > row && y < 560).sort((a, b) => a.y - b.y)[0]!;

  // Slide the sky until the star is there. The finger stops first, so that nothing keeps gliding,
  // and the first bit of a slide does not count, so it may take more than one.
  let now: { x: number; y: number } = star;
  for (let slide = 0; slide < 4 && Math.abs(now.y - row) > 8; slide++) {
    const by = row - now.y;
    await page.mouse.move(195, 500);
    await page.mouse.down();
    await page.mouse.move(195, 500 + by + Math.sign(by) * 16, { steps: 12 });
    await settled(star.id);
    await page.mouse.up();
    now = await settled(star.id);
  }
  expect(Math.abs(now.y - row)).toBeLessThan(9);
  await page.touchscreen.tap(now.x, now.y);
  await expect(at('star-sheet')).toBeVisible();
  noErrors();
});
