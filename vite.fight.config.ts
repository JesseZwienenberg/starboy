import { defineConfig } from 'vite';

/**
 * The fight proof, next to the game that is live. Runs after the main build, so the
 * list of offline files of the game stays without it: a new proof is no update of the game.
 */
export default defineConfig({
  root: 'gevecht',
  base: './',
  publicDir: '../public',
  build: { target: 'es2023', outDir: '../dist/gevecht', emptyOutDir: true },
});
