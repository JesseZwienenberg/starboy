import { expect, test } from '@playwright/test';
import { player, watchErrors } from './play.ts';

test('a double tap never opens two screens, nor presses what comes to light below', async ({ page }) => {
  test.setTimeout(180_000);
  const noErrors = watchErrors(page);
  const { at, tap } = player(page);
  const open = page.locator('.panels > *');
  /** Two clicks in one place in the same moment, each on whatever is there by then. */
  const twice = async (id: string) => {
    const box = (await at(id).boundingBox())!;
    await page.evaluate(([x, y]) => {
      for (let i = 0; i < 2; i++) document.elementFromPoint(x!, y!)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x!, clientY: y! }));
    }, [box.x + box.width / 2, box.y + box.height / 2]);
  };
  await page.goto('./');
  await tap('skip-opening');
  await tap('starter-first-strike');

  for (const button of ['points', 'open-day', 'open-more', 'open-motor', 'open-opponents', 'open-find']) {
    await test.step(button, async () => {
      await twice(button);
      await expect(open).toHaveCount(1);
      await page.goBack();
      await expect(open).toHaveCount(0);
    });
  }

  await test.step('taking the point of the day does not start an attempt', async () => {
    await tap('open-day');
    await tap('activity-rest');
    await twice('day-take');
    await expect(open).toHaveCount(0);
    await expect(at('open-day')).toBeHidden();
    await expect(at('start')).toBeVisible();
  });

  await test.step('the second tap on a list does not press what lies in the next screen', async () => {
    await tap('open-opponents');
    await twice('challenge-tennis-player');
    await expect(open).toHaveCount(2);
  });
  noErrors();
});
