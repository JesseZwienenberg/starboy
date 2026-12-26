/** Takes a picture of the preview: `node tools/models/look.ts out.png "boss=the-wall&focus=1"`. */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const [out = 'bosses.png', query = ''] = process.argv.slice(2);
const asked = new URLSearchParams(query);
const names = (asked.get('until') ?? asked.get('boss'))?.split(',') ?? Array(4);
const scale = Number(asked.get('scale') ?? 1);
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 390 * names.length, height: 800 }, deviceScaleFactor: scale });
  page.on('pageerror', (error) => console.error(error.message));
  page.on('console', (message) => { if (message.type() === 'error') console.error(message.text()); });
  await page.goto(new URL(`tools/models/preview/index.html?still&${query}`, server.resolvedUrls!.local[0]).href);
  await page.waitForSelector('body[data-ready]', { timeout: 45_000 });
  await page.screenshot({ path: out });
} finally {
  await browser.close();
  await server.close();
}
