import { expect, test } from '@playwright/test';
import { watchErrors } from './play.ts';

test('the fight proofs have their own address and leave the game alone', async ({ page }) => {
  const calm = watchErrors(page);
  // First the game, so its service worker is there: it also covers the address of the proof.
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const cached = await page.evaluate(async () => (await (await caches.open('starboy')).keys()).map((request) => request.url));
  expect(cached.length).toBeGreaterThan(5);
  expect(cached.filter((url) => url.includes('gevecht') || url.includes('the-wall-fight'))).toEqual([]);

  const saves = () => page.evaluate(async () => (await indexedDB.databases()).map(({ name }) => name));
  const before = await saves();
  await page.goto('./gevecht/');
  await expect(page).toHaveTitle('Starboy: het gevecht');
  await expect(page.locator('#sky')).toBeVisible();
  expect(await saves()).toEqual(before);

  await page.goto('./gevecht2/');
  await expect(page).toHaveTitle('Starboy: het gevecht, tweede proef');
  await expect(page.locator('#sky')).toBeVisible();
  // The second proof keeps its own progress, never under the name of the game.
  expect((await saves()).filter((name) => name === 'starboy')).toEqual(before.filter((name) => name === 'starboy'));
  calm();
});
