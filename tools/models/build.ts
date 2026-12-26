/** Writes `public/models/*.bin`: `node tools/models/build.ts [name ...]`, without names all of them. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawConstellation, type ConstellationOptions } from './constellation.ts';
import { encodeModel } from './encode.ts';
import type { Mesh } from './mesh.ts';

interface Recipe { make(): Promise<Mesh>; sky: ConstellationOptions }

const RECIPES: Record<string, Recipe> = {
  'tennis-player': {
    make: async () => (await import('./from-reference.ts')).fromReference('tennis'),
    sky: { seed: 31, count: 230, apart: 0.55 },
  },
  'eight-headed': {
    make: async () => (await import('./from-reference.ts')).fromReference('hydra'),
    sky: { seed: 32, count: 330, apart: 0.62 },
  },
  'the-wall': {
    make: async () => (await import('./the-wall.ts')).theWall(),
    sky: { seed: 33, count: 230, apart: 0.62 },
  },
  'the-wall-fight': {
    make: async () => (await import('./the-wall.ts')).theWallThatFights(),
    sky: { seed: 35, count: 290, apart: 0.62 },
  },
  'empty-page': {
    make: async () => (await import('./empty-page.ts')).emptyPage(),
    sky: { seed: 34, count: 230, apart: 0.55, skip: (part) => part === 1 || part === 2 },
  },
};

const folder = new URL('../../public/models/', import.meta.url);
mkdirSync(folder, { recursive: true });
const asked = process.argv.slice(2);
for (const name of asked.length > 0 ? asked : Object.keys(RECIPES)) {
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`Unknown model ${name}, choose from ${Object.keys(RECIPES).join(', ')}`);
  const mesh = await recipe.make();
  const file = encodeModel(mesh, drawConstellation(mesh, recipe.sky));
  writeFileSync(new URL(`${name}.bin`, folder), file);
  console.log(`${name}: ${mesh.part.length} points, ${mesh.indices.length / 3} triangles, ${Math.round(file.length / 1024)} KB`);
}
