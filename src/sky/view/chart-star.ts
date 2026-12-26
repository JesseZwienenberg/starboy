import type { ChallengeId, RegionId, StarId } from '../../contracts/index.ts';
import type { FightSkyMap, FightStarDef } from '../../contracts/fight/index.ts';
import { HEART, type AnyMap } from '../map/index.ts';

/** All the view needs to know to draw a star. The stars of the old sky have this shape too. */
export type ChartStar = { id: StarId; x: number; y: number } & (
  | { kind: 'heart' }
  | {
    kind: 'small' | 'big' | 'duo' | 'ability' | 'twist';
    region: RegionId;
    /** Only for a duo star. */
    otherRegion?: RegionId;
    fromBoss?: ChallengeId;
  });
export type ChartMap = AnyMap<ChartStar>;

/** The large sky as the view draws it. */
export function chartOf(map: FightSkyMap, defs: readonly FightStarDef[]): ChartMap {
  const known = new Map(defs.map((def) => [def.id, def]));
  return {
    paths: map.paths,
    stars: [
      { kind: 'heart', id: HEART, x: 0, y: 0 },
      ...map.stars.map(({ id, star, region, x, y, fromBoss }): ChartStar => {
        const def = known.get(star);
        const otherRegion = def?.kind === 'duo' ? def.regions.find((one) => one !== region) : undefined;
        return { id, x, y, region, kind: def?.kind ?? 'small', ...(otherRegion && { otherRegion }), ...(fromBoss && { fromBoss }) };
      }),
    ],
  };
}
