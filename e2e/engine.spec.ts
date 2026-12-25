import { expect, test } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { outcomes } from '../tests/engine/outcomes.ts';

/** Serves the source files as they are, so the browser runs the same motor Node does. */
let server: ViteDevServer;
test.beforeAll(async () => {
  server = await createServer({ configFile: false, logLevel: 'error', server: { port: 4199, strictPort: true } });
  await server.listen();
});
test.afterAll(() => server.close());

test('the motor gives exactly the same outcomes in Chromium as in Node', async ({ page }) => {
  await page.goto('http://localhost:4199/');
  const inBrowser = await page.evaluate(async (path) => (await import(path)).outcomes(), '/tests/engine/outcomes.ts');
  expect(inBrowser).toEqual(outcomes());
});

test('the motor answers from a worker', async ({ page }) => {
  await page.goto('http://localhost:4199/');
  const { fromWorker, direct } = await page.evaluate(async ([workerPath, enginePath]) => {
    const { createEngineWorker } = await import(workerPath!);
    const { engine, bosses } = await import(enginePath!);
    const input = { loadout: { parts: ['vibora', 'smith', 'diesel', 'swimmer'], effects: [], orders: [] }, challenge: bosses[0] };
    const worker = createEngineWorker();
    return { fromWorker: await worker.explain(input), direct: engine.explain(input) };
  }, ['/src/engine/worker/index.ts', '/src/engine/index.ts']);
  expect(fromWorker).toEqual(direct);
});
