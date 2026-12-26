import { expect, test, type Page } from '@playwright/test';
import type { FightTrial } from '../src/ui/fight/index.ts';
import { watchErrors } from './play.ts';

interface Trial { starboy: FightTrial['test'] }
const look = (page: Page) => page.evaluate(() => {
  const state = (window as unknown as Trial).starboy.state!;
  return { turn: state.turn.number, hp: state.hp, boss: state.foes[0]!.hp, attack: state.coming[0]?.attack, over: !!state.result };
});
/** Until the next choice, or the end. */
const playOut = (page: Page) => page.evaluate(() => (window as unknown as Trial).starboy.advance(200));
const tapper = (page: Page) => (id: string) => page.getByTestId(id).tap();
const ready = (page: Page) => expect(page.locator('.fight.choosing')).toBeVisible({ timeout: 60_000 });

async function open(page: Page) {
  await page.goto('./gevecht/');
  // The test moves the clock, so a slow machine sees the same fight.
  await page.evaluate(() => (window as unknown as Trial).starboy.manual(true));
}

test('the first practice fight, from the first card to the next level', async ({ page }) => {
  test.setTimeout(180_000);
  const calm = watchErrors(page);
  const tap = tapper(page);
  await open(page);
  await tap('learn');
  await ready(page);

  await expect(page.getByTestId('lesson-hit')).toBeVisible();
  // Only what the card asks for works.
  await tap('rest');
  await expect(page.getByTestId('move')).toBeHidden();
  const before = await look(page);
  await tap('ability-0-0');
  await expect(page.getByTestId('ahead')).toBeVisible();
  // Reading about a move does nothing yet.
  expect((await look(page)).turn).toBe(before.turn);
  await tap('confirm');
  await playOut(page);
  const second = await look(page);
  expect(second.turn).toBe(before.turn + 1);
  expect(second.boss).toBeLessThan(before.boss);

  await expect(page.getByTestId('lesson-dodge')).toBeVisible();
  await tap('dodge');
  await tap('confirm');
  await playOut(page);
  expect((await look(page)).hp).toBeGreaterThanOrEqual(second.hp);

  for (let i = 0; i < 20 && !(await look(page)).over; i += 1) {
    const able = page.locator('.fight button.helps, .ability:not(.off):not(.aside)').first();
    await (await able.count() ? able : page.getByTestId('rest')).tap();
    await tap('confirm');
    await playOut(page);
  }
  await expect(page.getByTestId('lesson-end')).toBeVisible({ timeout: 40_000 });
  await tap('lesson-next');
  await ready(page);
  // The second level has more buttons, and stopping goes back to the start.
  await expect(page.getByTestId('ability-0-1')).toBeVisible();
  await tap('menu');
  await tap('open-guide');
  await page.getByTestId('guide').getByTestId('close').tap();
  await tap('stop');
  await expect(page.getByTestId('learn')).toContainText('2 van 4', { timeout: 40_000 });
  calm();
});

test('a real fight, lost by only resting', async ({ page }) => {
  test.setTimeout(180_000);
  const calm = watchErrors(page);
  const tap = tapper(page);
  await open(page);
  await tap('build-trial-smith');
  await tap('begin');
  await ready(page);
  await expect(page.locator('.ability')).toHaveCount(8);
  for (let i = 0; i < 80 && !(await page.evaluate(() => !!(window as unknown as Trial).starboy.state?.result)); i += 1) {
    await tap('rest');
    await tap('confirm');
    await playOut(page);
    if (i === 0) await expect(page.getByTestId('last-turn')).toBeVisible();
  }
  await expect(page.getByTestId('verdict')).toBeVisible({ timeout: 40_000 });
  await tap('other');
  await expect(page.getByTestId('begin')).toBeVisible();
  calm();
});
