import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative, so the same build works on GitHub Pages under /starboy/ and locally.
  base: './',
  build: { target: 'es2023' },
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'] },
});
