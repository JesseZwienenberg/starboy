import { FIRST_BOSS_IDS, REGION_IDS } from '../../contracts/index.ts';
import type { SkyInput } from './generate.ts';

/** Stand-in data with the real amounts, for tests and the preview page. The real data is in `src/engine/data`. */
export const sampleInput: SkyInput = {
  smallKinds: [
    ...Array.from({ length: 12 }, (_, i) => ({ id: `kind-${i}`, effects: [] })),
    ...REGION_IDS.map((region) => ({ id: `${region}-kind`, region, effects: [] })),
  ],
  bigStars: REGION_IDS.flatMap((region) =>
    Array.from({ length: 6 }, (_, i) => ({ id: `${region}-big-${i}`, region, effects: [] }))),
  duoStars: REGION_IDS.map((region, i) => {
    const other = REGION_IDS[(i + 1) % REGION_IDS.length]!;
    return { id: `${region}-${other}`, regions: [region, other] as const, effects: [] };
  }),
  bosses: FIRST_BOSS_IDS,
};
