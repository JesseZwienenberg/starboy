/** The players of the gate, in the sky as a new player sees it. */
import { bigStars, bosses, duoStars, parts, smallKinds } from '../../src/engine/data/index.ts';
import { createSearch } from '../../src/engine/search.ts';
import { generateSky, visibleSky } from '../../src/sky/map/index.ts';

const sky = visibleSky(generateSky({ smallKinds, bigStars, duoStars, bosses: bosses.map((boss) => boss.id) }), []);
export const catalog = { parts, sky, smallKinds, bigStars, duoStars, items: [] };
export const { randomBuild, mutate, toLoadout, bigStarsOf } = createSearch(catalog);
export type { SearchBuild as GateBuild } from '../../src/engine/search.ts';
