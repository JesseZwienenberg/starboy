import { expect, test, type Page } from '@playwright/test';
import type { FightTrial } from '../src/ui/fight/index.ts';
import { watchErrors } from './play.ts';

interface Trial { starboy: FightTrial['test'] }
const advance = (page: Page, ticks: number) => page.evaluate((n) => (window as unknown as Trial).starboy.advance(n), ticks);
const look = (page: Page) => page.evaluate(() => {
  const state = (window as unknown as Trial).starboy.state!;
  const next = state.coming.find((one) => !one.planned);
  return { tick: state.tick, hp: state.hp, boss: state.foes[0]!.hp, dodges: state.dodges, attack: next?.attack, lands: next?.lands };
});

test('the practice fight explains everything, step by step', async ({ page }) => {
  test.setTimeout(300_000);
  const calm = watchErrors(page);
  const tap = (id: string) => page.getByTestId(id).tap();
  /** What the cards ask for. Every other card has a button to go on. */
  const asked: Readonly<Record<string, string>> = {
    first: 'ability-0-0', chain: 'ability-1-0', chain2: 'ability-2-0', chain3: 'ability-3-0', dodge: 'dodge', pause: 'pause',
    guard: 'ability-0-1', ace: 'dodge', open: 'ability-2-1', burst: 'burst',
  };
  await page.goto('./gevecht/');
  await page.evaluate(() => (window as unknown as Trial).starboy.manual(true));
  await tap('learn');
  await expect(page.locator('.fight:not(.arriving)')).toBeVisible({ timeout: 60_000 });

  const card = page.locator('.standstill:not([hidden]) .lesson-card');
  const seen: string[] = [];
  for (let i = 0; i < 40 && seen.at(-1) !== 'finish'; i += 1) {
    for (let n = 0; n < 20 && !(await card.isVisible()); n += 1) await advance(page, 10);
    const id = (await card.getAttribute('data-card'))!;
    seen.push(id);
    if (id === 'first') {
      // Anything else is not what it asked for.
      await tap('ability-1-0');
      await expect(card).toHaveAttribute('data-card', 'first');
    }
    await tap(asked[id] ?? 'lesson-next');
    if (id === 'pause') await tap('pause');
  }
  expect(new Set(seen).size).toBe(24);
  expect(seen).toHaveLength(24);
  const { boss } = await look(page);
  await tap('ability-0-0');
  await advance(page, 15);
  expect((await look(page)).boss).toBeLessThan(boss);
  await tap('pause');
  await tap('still-guide');
  await expect(page.getByTestId('guide')).toBeVisible();
  await page.getByTestId('guide').getByTestId('close').tap();
  await tap('stop');
  await expect(page.getByTestId('learn')).toBeVisible({ timeout: 40_000 });
  calm();
});

test('a fight against the first boss, with taps', async ({ page }) => {
  test.setTimeout(120_000);
  const calm = watchErrors(page);
  const tap = (id: string) => page.getByTestId(id).tap();
  await page.goto('./gevecht/');
  // The test moves the clock, so a slow machine sees the same fight.
  await page.evaluate(() => (window as unknown as Trial).starboy.manual(true));
  await tap('build-trial-smith');
  await tap('begin');
  await expect(page.locator('.fight:not(.arriving)')).toBeVisible({ timeout: 60_000 });

  await test.step('an ability hurts him', async () => {
    const before = await look(page);
    await tap('ability-0-0');
    await advance(page, 15);
    expect((await look(page)).boss).toBeLessThan(before.boss);
  });

  await test.step('a new attack makes everything stand still, and evading works', async () => {
    for (let i = 0; i < 20 && (await look(page)).attack !== 'top-spin'; i += 1) {
      await advance(page, 10);
      if (await page.getByTestId('standstill').isVisible() && (await look(page)).attack !== 'top-spin') await tap('pause');
    }
    for (let i = 0; i < 20 && !(await page.getByTestId('standstill').isVisible()); i += 1) await advance(page, 5);
    const still = await look(page);
    expect(still.attack).toBe('top-spin');
    expect(await advance(page, 10)).toBe(0);
    await tap('dodge');
    if (await page.getByTestId('standstill').isVisible()) await tap('pause');
    await advance(page, still.lands! + 1);
    const after = await look(page);
    expect(after.dodges).toBeLessThan(still.dodges);
    expect(after.hp).toBeGreaterThanOrEqual(still.hp);
  });

  await test.step('who does nothing loses, reads why, and can go again', async () => {
    for (let i = 0; i < 80 && !(await page.getByTestId('outcome').isVisible()); i += 1) {
      if (await page.getByTestId('standstill').isVisible()) await tap('pause');
      await page.evaluate(() => (window as unknown as Trial).starboy.state && (window as unknown as Trial).starboy.advance(60));
      if (!(await page.evaluate(() => ((window as unknown as Trial).starboy.state?.hp ?? 0) > 0))) break;
    }
    await expect(page.getByTestId('verdict')).toBeVisible({ timeout: 40_000 });
    await tap('other');
    await expect(page.getByTestId('begin')).toBeVisible();
  });
  calm();
});
