import { bigStars, bosses, duoStars, smallKinds } from '../engine/index.ts';
import { generateSky } from '../sky/map/index.ts';

/** The whole sky of the game, with the stars of every boss. */
export const sky = generateSky({ smallKinds, bigStars, duoStars, bosses: bosses.map((boss) => boss.id) });
