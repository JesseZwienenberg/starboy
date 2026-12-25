import type { Effect } from './effects.ts';
import type { Orders } from './orders.ts';
import type { BigStarId, DuoStarId, ItemId, PartId, RegionId, SmallStarKindId, StarId, StarterBuildId } from './vocabulary.ts';

/** `plain` is a point earned in the game itself; the rest are day points. */
export type PointColor = 'plain' | 'white' | RegionId;

/** The four parts from left to right, all different. */
export type PartRow = readonly [PartId, PartId, PartId, PartId];

/** The player's own setup, as it is edited and saved. */
export interface Build {
  /** Every lit star with the colour of the point that lit it. The Heart is left out. */
  stars: Readonly<Record<StarId, PointColor>>;
  parts: PartRow;
  orders: Orders;
  /** What each part carries. */
  partItems: Readonly<Partial<Record<PartId, ItemId>>>;
  selfItem?: ItemId;
}

export interface SavedBuild {
  id: string;
  name: string;
  build: Build;
}

export interface StarterBuild {
  id: StarterBuildId;
  /** Uses exactly the points a new player has, all `plain`. */
  build: Build;
}

/** Where an effect came from, so an explanation can name it. */
export type EffectSource =
  | { from: 'heart' }
  | { from: 'small'; star: StarId; kind: SmallStarKindId }
  | { from: 'big'; id: BigStarId }
  | { from: 'duo'; id: DuoStarId }
  | { from: 'item'; id: ItemId; carrier: PartId | 'self' };

export interface LoadoutEffect {
  source: EffectSource;
  effect: Effect;
  /** 1.5 for a point in its own region, 1.25 for a white one, otherwise 1. Scales `StatEffect.value`. */
  strength: number;
}

/**
 * A build with everything looked up: all the motor needs to run. The first
 * challenge has only two parts, so the row is not always four long.
 *
 * Adding numbers in another order can change the last digit, so whoever makes a
 * loadout sorts `effects` by source. Lighting stars in another order then never
 * changes an outcome.
 */
export interface Loadout {
  parts: readonly PartId[];
  effects: readonly LoadoutEffect[];
  orders: Orders;
}
