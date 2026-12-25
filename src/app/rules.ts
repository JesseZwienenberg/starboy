/** All data of the game in one place, and the rules on top of it. Also used without a screen, by the simulated player. */
import type { GameData } from '../contracts/index.ts';
import { items, opening, ordinary, starters } from '../content/index.ts';
import { bigStars, bosses, duoStars, parts, smallKinds } from '../engine/index.ts';
import { createGameRules, discoveries } from '../game/index.ts';
import { generateSky } from '../sky/map/index.ts';

const sky = generateSky({ smallKinds, bigStars, duoStars, bosses: bosses.map((boss) => boss.id) });

export const data: GameData = {
  catalog: { parts, sky, smallKinds, bigStars, duoStars, items },
  bosses, ordinary, starters, discoveries, opening,
};
export const rules = createGameRules(data);
