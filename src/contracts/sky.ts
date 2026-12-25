import type { Effect } from './effects.ts';
import type {
  BigStarId, ChallengeId, DuoStarId, PartId, RegionId, SmallStarKindId, StarId,
} from './vocabulary.ts';

/** A kind of ordinary star. Many stars in the sky share one kind. */
export interface SmallStarKindDef {
  id: SmallStarKindId;
  /** Left out: may appear in every region. */
  region?: RegionId;
  effects: readonly Effect[];
}

/** A big star changes a rule, with an advantage and a price. Each appears once in the sky. */
export interface BigStarDef {
  id: BigStarId;
  region: RegionId;
  /** The part it is about. The search tool only picks it for builds that use this part. */
  part?: PartId;
  effects: readonly Effect[];
}

/** A star on the border of two regions. */
export interface DuoStarDef {
  id: DuoStarId;
  regions: readonly [RegionId, RegionId];
  effects: readonly Effect[];
}

interface SkyStarBase {
  /** Stays the same when the sky grows; saved builds point at it. */
  id: StarId;
  region: RegionId;
  /** Position in sky units. The Heart is at 0,0 and y points up. */
  x: number;
  y: number;
  /** The star only exists once this boss has been beaten. */
  fromBoss?: ChallengeId;
}

export type SkyStar =
  /** The Heart: always lit, costs nothing, every path starts here. */
  | { kind: 'heart'; id: StarId; x: number; y: number }
  | (SkyStarBase & { kind: 'small'; smallKind: SmallStarKindId })
  | (SkyStarBase & { kind: 'big'; bigStar: BigStarId })
  | (SkyStarBase & { kind: 'duo'; duoStar: DuoStarId; otherRegion: RegionId });

/** The whole sky as the generator makes it. The same input always gives the same map. */
export interface SkyMap {
  stars: readonly SkyStar[];
  /** Paths between stars. They work in both directions. */
  paths: readonly (readonly [StarId, StarId])[];
}
