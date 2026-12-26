import { expect, type Page } from '@playwright/test';
import { texts } from '../src/content/index.ts';
import { data } from '../src/app/rules.ts';
import type { StarId } from '../src/contracts/index.ts';
import type { Change } from './plan.ts';

interface Eyes { starboy: { focus(star: StarId): void; where(star: StarId): { x: number; y: number } | undefined } }

function nameOf(id: StarId): string {
  const star = data.catalog.sky.stars.find((one) => one.id === id)!;
  if (star.kind === 'big') return texts.bigStars[star.bigStar]!.name;
  if (star.kind === 'duo') return texts.duoStars[star.duoStar]!.name;
  return star.kind === 'small' ? texts.smallKinds[star.smallKind]!.name : '';
}

/** What a thumb can do. Everything goes through taps, like on a phone. */
export function player(page: Page) {
  const at = (id: string) => page.getByTestId(id).first();
  let tapped = 0;
  /** At the pace of a person: two taps in one place right after each other count as a double tap. */
  const tap = async (id: string) => {
    await page.waitForTimeout(Math.max(0, tapped + 450 - Date.now()));
    await at(id).tap();
    tapped = Date.now();
  };
  const me = {
    at,
    tap,
    /** Starts an attempt and goes straight to the result. */
    async attempt(button: 'start' | 'again' = 'start') {
      await tap(button);
      await tap('skip');
      await expect(at('result')).toBeVisible({ timeout: 40_000 });
    },
    /**
     * Starts the attempt that beats a boss for the first time: one tap goes to his fall, the next one to the result.
     * Not waiting for the end of the fall: without a graphics card that takes a minute or more.
     */
    async firstWin() {
      await tap('start');
      await tap('skip');
      await expect(at('skip')).toBeVisible();
      await expect(at('result')).toBeHidden();
      await tap('skip');
      await expect(at('result')).toBeVisible({ timeout: 40_000 });
    },
    /** Where a star is once the sky stands still. */
    async settled(star: StarId) {
      // Counted in drawn frames, because a machine without a graphics card draws only a few a second.
      return page.evaluate((id) => new Promise<{ x: number; y: number }>((done) => {
        const { where } = (window as unknown as Eyes).starboy;
        let last = where(id);
        let still = 0;
        const look = () => {
          const now = where(id);
          still = now && last && Math.hypot(now.x - last.x, now.y - last.y) < 0.2 ? still + 1 : 0;
          last = now;
          if (now && still > 5) done(now); else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }), star);
    },
    /** Moves the sky to a star, waits until it stands still, and taps it. */
    async pick(star: StarId) {
      await page.evaluate((id) => (window as unknown as Eyes).starboy.focus(id), star);
      const place = await me.settled(star);
      await page.touchscreen.tap(place.x, place.y);
      await expect(at('star-name')).toHaveText(nameOf(star));
    },
    async change(change: Change) {
      if (change.do === 'swap') {
        await tap('open-motor');
        await tap(`part-${change.part}`);
        await tap(`swap-${change.with}`);
        await tap('trade');
        await page.goBack();
        await expect(at('motor')).toBeHidden();
        return;
      }
      await me.pick(change.star);
      await tap(change.do === 'light' ? 'light' : 'return-star');
      // Lighting a big star is a moment of its own; a tap ends it.
      await expect(at('star-sheet')).toBeHidden();
    },
    async takeDay(...activities: string[]) {
      await tap('open-day');
      for (const activity of activities) await tap(`activity-${activity}`);
      await tap('day-take');
    },
    async back() {
      await tap('to-build');
      await expect(at('result')).toBeHidden();
    },
    /** From the dark sky to the first own build. */
    async opening(starter = 'first-strike') {
      await expect(at('whisper')).toBeVisible();
      await page.touchscreen.tap(195, 400);
      await expect(at('say')).toBeVisible({ timeout: 20_000 });
      await me.attempt();
      await me.back();
      await tap('swap');
      await me.attempt();
      await me.back();
      await tap(`starter-${starter}`);
      await expect(at('open-motor')).toBeVisible();
    },
  };
  return me;
}

/** Fails the test at the end when anything went wrong in the page. */
export function watchErrors(page: Page): () => void {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error.stack)));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  return () => expect(errors).toEqual([]);
}
