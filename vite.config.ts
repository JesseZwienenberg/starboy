import { defineConfig } from 'vitest/config';
import { offline } from './src/app/pwa/plugin.ts';

export default defineConfig({
  // Relative, so the same build works on GitHub Pages under /starboy/ and locally.
  base: './',
  build: { target: 'es2023' },
  // Only the fight proof uses this model. Take it off the list once the new fight is the game.
  plugins: [offline({ without: ['models/the-wall-fight.bin'] })],
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'] },
});
