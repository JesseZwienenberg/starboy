import { expect, test } from '@playwright/test';
import { planToWin } from './plan.ts';
import { player, watchErrors } from './play.ts';

test('a beaten boss and the three days after it, with taps', async ({ page }) => {
  test.setTimeout(240_000);
  const noErrors = watchErrors(page);
  const { at, tap, attempt, firstWin, back, change, takeDay } = player(page);
  const evening = (day: number) => page.clock.setFixedTime(new Date(`2030-05-0${day}T20:00:00`));
  /** The app was away and comes back. */
  const wake = () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await evening(1);
  await page.goto('./');
  await tap('skip-opening');
  await tap('starter-first-strike');

  await test.step('day 1: a better build beats the first boss', async () => {
    await attempt();
    await expect(at('rewards')).toContainText('kwart');
    await back();
    await takeDay('rest');
    // A starter build uses the thirty points everyone begins with.
    await expect(at('open-day')).toBeHidden();
    const points = 30 + Number.parseInt(await at('points').innerText(), 10);
    for (const one of planToWin('first-strike', 'tennis-player', points, 'sleep')) await change(one);
    await firstWin();
    await expect(at('verdict')).toContainText(/Verslagen|Gehaald/);
    await back();
    await expect(at('open-chest')).toBeVisible({ timeout: 30_000 });
    await expect(at('start')).toBeEnabled();
  });

  await test.step('day 2: a new point, and a heavier version of the boss', async () => {
    await evening(2);
    await wake();
    await takeDay('together');
    await tap('open-opponents');
    await tap('challenge-tennis-player');
    await tap('hardening-fifth-set');
    await tap('start-here');
    await tap('skip');
    await expect(at('result')).toBeVisible();
    await back();
  });

  await test.step('day 3: the Star of the Day, and an item for a part', async () => {
    await evening(3);
    await wake();
    await tap('open-opponents');
    await page.locator('.opponent.daily').tap();
    await tap('start-here');
    await tap('skip');
    await expect(at('result')).toBeVisible();
    await back();
  });

  await test.step('day 4: the forgotten point simply waits, without a word about it', async () => {
    await page.reload();
    await evening(4);
    await wake();
    await takeDay('padel');
    await takeDay('cooking');
    await expect(at('open-day')).toBeHidden();
    await expect(page.locator('#app')).not.toContainText(/gemist|vergeten|dagen achter/i);
  });
  noErrors();
});
