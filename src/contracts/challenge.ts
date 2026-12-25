import type { ChallengeId, Force, ForceVec, HardeningId, PartId, Share } from './vocabulary.ts';

export interface Phase {
  ticks: number;
  /** What it asks per tick, before `ChallengeDef.scale`. */
  demand: ForceVec;
}

/**
 * The fixed set of building blocks for mean rules. Bosses, their hardenings, the
 * ordinary challenges and the Star of the Day are made of these and of nothing
 * else. The Motor thread owns this list, like `effects.ts`.
 */
export interface TraitParams {
  /** Shortages cost more Reserve. */
  shortageHurts: { factor: number };
  /** Each shortage costs more than the one before. */
  shortageBuilds: { growth: number };
  /** What you give too much comes back as extra demand on the next tick. */
  returnsOverflow: { share: Share; max: number };
  /** Parts pass nothing on. */
  linksOff: Record<never, never>;
  /** The row works from right to left. */
  rowReversed: Record<never, never>;
  /** Working tires more. */
  tiring: { factor: number };
  /** Resting and Rest do less. */
  poorRest: { factor: number };
  /** Fatigue is not eased between phases. */
  fatigueStays: Record<never, never>;
  /** You start without stock. */
  emptyStart: Record<never, never>;
  /** Parts that do not make `force` hardly work until `amount` of it has been made. */
  frozenUntil: { force: Force; amount: number; output: Share };
  /** The stock holds less or more. */
  stockSize: { factor: number };
  /** Part of the stock leaks away every tick. */
  stockLeaks: { share: Share };
  /** You start with less or more Reserve. */
  reserveSize: { factor: number };
  /** Demand is higher or lower, for one force or for all. */
  demandScale: { factor: number; force?: Force };
  /** Demand grows every phase. */
  demandGrows: { perPhase: number };
  /** A part stays home. */
  partOut: { part: PartId };
  /** Fewer orders count. */
  ordersLimited: { count: 0 | 1 | 2 };
}
export type TraitId = keyof TraitParams;

export type Trait = {
  [T in TraitId]: {
    trait: T;
    params: TraitParams[T];
    /** Share of all ticks after which it starts. Left out: from the beginning. */
    from?: Share;
    /** Share of all ticks after which it ends. Left out: until the end. */
    until?: Share;
  };
}[TraitId];

export interface ChallengeDef {
  id: ChallengeId;
  kind: 'ordinary' | 'boss' | 'daily';
  phases: readonly Phase[];
  /** Multiplies all demand. This is the knob the search tool turns. */
  scale: number;
  traits: readonly Trait[];
  /** Only this many parts, from the left of the row, take part. Left out: all four. */
  partCount?: 2 | 3;
}

/** A heavier version of a boss. Any set of a boss's hardenings can be on together. */
export interface HardeningDef {
  id: HardeningId;
  traits: readonly Trait[];
}

export interface BossDef extends ChallengeDef {
  kind: 'boss';
  hardenings: readonly [HardeningDef, HardeningDef, HardeningDef];
  /** File name of the 3D model and id of the music. Several bosses may share one. */
  model: string;
  theme: string;
}
