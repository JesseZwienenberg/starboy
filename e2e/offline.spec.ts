import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';

/** Everything from `dist` is on the phone once the worker is active. */
const ready = () => navigator.serviceWorker.ready.then(() => undefined);

test('after one visit the whole game opens without a network', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await page.evaluate(ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('Starboy');
  await expect(page.locator('canvas')).toBeVisible();
  // Nobody has seen a boss yet, and still every model is there.
  const sizes = await page.evaluate(async () => {
    const names = ['tennis-player', 'the-wall', 'empty-page', 'eight-headed'];
    return Promise.all(names.map(async (name) => (await (await fetch(`models/${name}.bin`)).arrayBuffer()).byteLength));
  });
  for (const size of sizes) expect(size).toBeGreaterThan(50_000);
  expect(errors).toEqual([]);
});

test('can be installed', async ({ page }) => {
  await page.goto('./');
  const manifest = await page.evaluate(async () => {
    const url = document.querySelector<HTMLLinkElement>('link[rel=manifest]')!.href;
    const found = await (await fetch(url)).json() as { icons: { src: string; sizes: string }[]; start_url: string; display: string };
    const icons = await Promise.all(found.icons.map(async (icon) => {
      const image = await createImageBitmap(await (await fetch(new URL(icon.src, url))).blob());
      return `${image.width}x${image.height}` === icon.sizes;
    }));
    return { ...found, icons, start: new URL(found.start_url, url).href };
  });
  expect(manifest.icons).toEqual([true, true, true]);
  expect(manifest.display).toBe('standalone');
  expect(manifest.start).toBe(new URL('./', page.url()).href);
});

/** Serves the build on its own address, and a newer version of it after `publish`. */
async function serveBuild() {
  let version = '';
  const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json' };
  const server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname.replace(/^\/$/, '/index.html');
    try {
      const body = await readFile(join('dist', path));
      response.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream');
      response.end(path === '/sw.js' ? `${body}${version}` : body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, done));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    publish: () => { version = '\n// next'; },
    close: () => server.close(),
  };
}

test('a new version waits until the player looks away', async ({ page }) => {
  const server = await serveBuild();
  await page.goto(server.url);
  await page.evaluate(ready);
  await page.evaluate(() => { document.title = 'still the old page'; });
  server.publish();
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    while (!registration.waiting) await new Promise((done) => setTimeout(done, 50));
  });
  await expect(page).toHaveTitle('still the old page');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page).toHaveTitle('Starboy');
  server.close();
});
