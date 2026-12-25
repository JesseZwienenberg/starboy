import { expect, test } from '@playwright/test';
import { player, watchErrors } from './play.ts';

test('the first quarter of an hour, with taps', async ({ page }) => {
  test.setTimeout(120_000);
  const noErrors = watchErrors(page);
  const { at, tap, attempt, back } = player(page);
  await page.goto('./');

  await expect(at('whisper')).toBeVisible();
  await page.touchscreen.tap(195, 400);
  await expect(at('say')).toBeVisible({ timeout: 20_000 });

  await test.step('two parts narrowly fail, and win the other way round', async () => {
    await attempt();
    await expect(at('verdict')).toContainText('Tot 9');
    await back();
    await tap('swap');
    await attempt();
    await expect(at('verdict')).toContainText('Gehaald');
    await back();
  });

  await test.step('thirty points, a starter build and a quarter of the first boss', async () => {
    await tap('starter-first-strike');
    await attempt();
    await expect(at('rewards')).toContainText('kwart');
    await expect(at('main-sentence')).toContainText('In fase');
  });

  await test.step('from a result to the next attempt within five seconds', async () => {
    // Measured in the page, from the touch itself: before it taps, Playwright waits for
    // several frames, and those are slow without a graphics card.
    const took = page.evaluate(() => new Promise<number>((done) => {
      addEventListener('pointerdown', (touch) => {
        const look = () => {
          if (document.querySelector('[data-testid=skip]')) done(performance.now() - touch.timeStamp);
          else requestAnimationFrame(look);
        };
        look();
      }, { capture: true, once: true });
    }));
    await tap('again');
    await expect(at('skip')).toBeVisible();
    expect(await took).toBeLessThan(5000);
    await tap('skip');
    await expect(at('result')).toBeVisible();
    await back();
  });

  await test.step('nothing is lost when the app opens again', async () => {
    const points = await at('points').innerText();
    await page.reload();
    await expect(at('points')).toHaveText(points);
    await expect(at('open-opponents')).toContainText('Tennisser');
  });
  noErrors();
});

test('all explanations can be skipped', async ({ page }) => {
  const noErrors = watchErrors(page);
  const { at, tap } = player(page);
  await page.goto('./');
  await tap('skip-opening');
  await tap('starter-own');
  await expect(at('points')).toContainText('30');
  noErrors();
});
