import { defineConfig } from 'vitest/config';
import { offline } from './src/app/pwa/plugin.ts';

export default defineConfig({
  // Relative, so the same build works on GitHub Pages under /starboy/ and locally.
  base: './',
  build: { target: 'es2023' },
  plugins: [offline()],
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'] },
});
