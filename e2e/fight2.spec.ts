import { expect, test, type Page } from '@playwright/test';
import type { TimedCommand } from '../src/contracts/fight/index.ts';
import { trialStarters } from '../src/content/fight-starters.ts';
import { trialArc } from '../src/game/trial.ts';
import type { FightWorkshop } from '../src/ui/fight/workshop/index.ts';
import type { WorkshopSave } from '../src/ui/fight/workshop/state.ts';
import { attempt, bossOf, planToWinFight } from './fight-plan.ts';
import { watchErrors } from './play.ts';

interface Trial { starboy: FightWorkshop['test'] }
const KEY = 'starboy-gevecht2';
const BOSS = 'tennis-player';
const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as WorkshopSave, KEY);

async function open(page: Page) {
  await page.goto('./gevecht2/');
  // The test moves the clock, so a slow machine sees the same fight.
  await page.evaluate(() => (window as unknown as Trial).starboy.manual(true));
}

/** Plays a fight that was worked out before, one move at a time, to its last word. */
async function fight(page: Page, commands: readonly TimedCommand[]) {
  await page.getByTestId('begin').tap();
  await expect(page.locator('.fight.choosing')).toBeVisible({ timeout: 60_000 });
  const moves = commands.map(({ command }) => (command.do === 'ability' ? `ability-${command.slot.place}-${command.slot.which}` : command.do));
  for (const move of moves.slice(0, 3)) {
    await page.getByTestId(move).tap();
    await page.getByTestId('confirm').tap();
    await page.evaluate(() => (window as unknown as Trial).starboy.advance(200));
  }
  // A tap waits for frames, which are slow without a graphics card. The rest goes through the same buttons in one go.
  await page.evaluate((rest) => {
    const press = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click();
    for (const move of rest) {
      press(move);
      press('confirm');
      (window as unknown as Trial).starboy.advance(200);
    }
  }, moves.slice(3));
  await expect(page.getByTestId('verdict')).toBeVisible({ timeout: 40_000 });
}

test('from a first build to beating the first boss, with what was earned on the way', async ({ page }) => {
  test.setTimeout(300_000);
  const calm = watchErrors(page);
  // One that does not win at once, but comes far enough to earn something.
  const { starter, first } = trialStarters.map((one) => ({ starter: one, first: attempt(one.build, {}, bossOf(BOSS)) }))
    .find(({ first: { result } }) => !result.won && result.reached >= trialArc.steps[0]!.at)!;
  await open(page);
  await page.getByTestId(`starter-${starter.id}`).tap();
  await page.getByTestId(`boss-${BOSS}`).tap();

  await fight(page, first.commands);
  await expect(page.getByTestId('gained')).toBeVisible();
  await page.getByTestId('other').tap();
  // The browser saw exactly the fight that was worked out here.
  const reached = (await saved(page)).best;
  expect(reached[BOSS]).toBeCloseTo(first.result.reached, 9);

  // What was earned can be used at once: a star, by way of the list.
  const before = Object.keys((await saved(page)).build.stars);
  await page.getByTestId('open-tree').tap();
  await page.getByTestId('open-list').tap();
  await page.locator('[data-testid^="starlist-"]:not(.lit)').filter({ hasText: /1$/ }).first().tap();
  await expect(page.getByTestId('star-name')).toBeVisible();
  await page.getByTestId('light').tap();
  await page.getByTestId('tree').getByTestId('close').tap();
  const after = await saved(page);
  expect(Object.keys(after.build.stars)).toHaveLength(before.length + 1);

  // It is all still there later.
  await open(page);
  await expect(page.getByTestId('begin')).toBeVisible();
  expect(await saved(page)).toEqual(after);

  // Finding a winning build is up to the player. The test puts one there, made of what was earned.
  const plan = planToWinFight(after.build, bossOf(BOSS), reached);
  await page.evaluate(([key, save]) => localStorage.setItem(key, save), [KEY, JSON.stringify({ ...after, build: plan.build })] as const);
  await open(page);
  await fight(page, plan.commands);
  await expect(page.getByTestId('verdict')).toContainText('Gewonnen');
  await expect(page.getByTestId('gained')).toBeVisible();
  expect((await saved(page)).best[BOSS]).toBe(1);

  // The game itself is left alone.
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([KEY]);
  calm();
});
