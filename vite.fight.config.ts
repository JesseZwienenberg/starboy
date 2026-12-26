import { defineConfig } from 'vite';

/**
 * The fight proofs, next to the game that is live: `--mode gevecht` or `--mode gevecht2`.
 * They run after the main build, so the list of offline files of the game stays without
 * them: a new proof is no update of the game.
 */
export default defineConfig(({ mode }) => ({
  root: mode,
  base: './',
  publicDir: '../public',
  build: { target: 'es2023', outDir: `../dist/${mode}`, emptyOutDir: true },
}));
