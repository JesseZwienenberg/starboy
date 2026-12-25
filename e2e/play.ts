import { expect, type Page } from '@playwright/test';

/** What a thumb can do. Everything goes through taps, like on a phone. */
export function player(page: Page) {
  const at = (id: string) => page.getByTestId(id).first();
  const tap = (id: string) => at(id).tap();
  return {
    at,
    tap,
    /** Starts an attempt and goes straight to the result. */
    async attempt(button: 'start' | 'again' = 'start') {
      await tap(button);
      await tap('skip');
      await expect(at('result')).toBeVisible();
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
      await this.attempt();
      await this.back();
      await tap('swap');
      await this.attempt();
      await this.back();
      await tap(`starter-${starter}`);
      await expect(at('open-motor')).toBeVisible();
    },
  };
}

/** Fails the test at the end when anything went wrong in the page. */
export function watchErrors(page: Page): () => void {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error.stack)));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  return () => expect(errors).toEqual([]);
}
