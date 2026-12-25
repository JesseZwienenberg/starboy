import { expect, test } from '@playwright/test';

test('the game loads without errors and without other servers', async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== baseURL) elsewhere.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./', { waitUntil: 'networkidle' });
  await expect(page).toHaveTitle('Starboy');
  expect(elsewhere).toEqual([]);
  expect(errors).toEqual([]);
});
