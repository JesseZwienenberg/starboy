import type { FightStarDef } from '../../contracts/fight/index.ts';
import { FIRST_BOSS_IDS, REGION_IDS } from '../../contracts/index.ts';
import type { FightSkyInput } from './fight-sky.ts';

const several = <T>(count: number, make: (index: number) => T) => Array.from({ length: count }, (_, i) => make(i));

/** Stand-in data with the amounts from docs/GEVECHT.md, for tests and the preview page. */
export const sampleFightInput: FightSkyInput = {
  stars: [
    ...several(24, (i): FightStarDef => ({
      id: `shared-${i}`, kind: 'small', regions: [REGION_IDS[i % 6]!, REGION_IDS[(i + 1 + (i % 5)) % 6]!], effects: [],
    })),
    ...REGION_IDS.flatMap((region, r): FightStarDef[] => [
      ...several(3, (i): FightStarDef => ({ id: `${region}-small-${i}`, kind: 'small', regions: [region], effects: [] })),
      ...several(12, (i): FightStarDef => ({ id: `${region}-big-${i}`, kind: 'big', regions: [region], effects: [] })),
      // The first two abilities are known from the start, so they have no star.
      ...several(4, (i): FightStarDef => ({
        id: `${region}-learn-${i + 2}`, kind: 'ability', regions: [region], ability: `${region}-ability-${i + 2}`, effects: [],
      })),
      ...several(18, (i): FightStarDef => ({
        id: `${region}-twist-${i}`, kind: 'twist', regions: [region], ability: `${region}-ability-${Math.floor(i / 3)}`, effects: [],
      })),
      ...several(2, (i): FightStarDef => ({
        id: `${region}-duo-${i}`, kind: 'duo', regions: [region, REGION_IDS[(r + 1) % 6]!], effects: [],
      })),
    ]),
  ],
  bosses: FIRST_BOSS_IDS,
};

/** Stand-in stars for the second proof. */
export const sampleTrialStars: readonly FightStarDef[] = REGION_IDS.flatMap((region) => [
  ...several(4, (i): FightStarDef => ({ id: `${region}-small-${i}`, kind: 'small', regions: [region], effects: [] })),
  ...several(2, (i): FightStarDef => ({ id: `${region}-big-${i}`, kind: 'big', regions: [region], effects: [] })),
]);
