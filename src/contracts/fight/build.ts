import type { EffectSource as OldSource, PointColor } from '../build.ts';
import type { ChallengeId, ItemId, RegionId, StarId, StarterBuildId } from '../vocabulary.ts';
import type { AbilityDef, FigureDef } from './abilities.ts';
import type { Effect } from './effects.ts';
import type { AbilityId, ElementId, FigureId, TwistId } from './vocabulary.ts';

/** Four different elements from left to right. */
export type Row = readonly [ElementId, ElementId, ElementId, ElementId];

/** What the player carries, next to one item per element. */
export const SELF_SLOTS = ['pocket', 'wrist', 'bag'] as const;
export type SelfSlot = (typeof SELF_SLOTS)[number];

/** The setup as it is edited and saved. */
export interface FightBuild {
  stars: Readonly<Record<StarId, PointColor>>;
  row: Row;
  /** Two per element, also remembered for elements that are not in the row now. */
  abilities: Readonly<Partial<Record<ElementId, readonly [AbilityId, AbilityId]>>>;
  /** At most `FIGURES_CARRIED`. */
  figures?: readonly FigureId[];
  elementItems: Readonly<Partial<Record<ElementId, ItemId>>>;
  selfItems: Readonly<Partial<Record<SelfSlot, ItemId>>>;
}

export interface SavedFightBuild {
  id: string;
  name: string;
  build: FightBuild;
}

export interface FightStarter {
  id: StarterBuildId;
  build: FightBuild;
}

export type FightSource =
  | Exclude<OldSource, { from: 'item' }>
  | { from: 'twist'; id: TwistId }
  | { from: 'item'; id: ItemId; carrier: ElementId | SelfSlot }
  /** A mean rule of the boss, or of a hardening. */
  | { from: 'boss' };

export interface SourcedEffect {
  source: FightSource;
  effect: Effect;
  /** For the colour of the point. Scales `StatEffect.value` only. */
  strength: number;
}

/** The place of an ability on the screen: column is the place in the row. */
export interface Slot {
  place: 0 | 1 | 2 | 3;
  /** The upper or the lower of the two. */
  which: 0 | 1;
}

/** A build with everything looked up: all the engine needs. `effects` are sorted by source. */
export interface FightLoadout {
  row: readonly ElementId[];
  /** In the order of the row. */
  abilities: readonly (readonly [AbilityDef, AbilityDef])[];
  effects: readonly SourcedEffect[];
  /**
   * With figures, also an empty list, the fight goes by signs and figures: they charge the burst, and a chain gives only
   * what an element passes on. Left out: the rules of the first proof, where a full chain does all that.
   */
  figures?: readonly FigureDef[];
}

/** Stars of the new sky. Small, big and duo stars keep their shape, with the new effects. */
export interface FightStarDef {
  id: string;
  /** Two that touch for a duo star. A small star may name every region it appears in; the other kinds name one. */
  regions: readonly [RegionId, ...RegionId[]];
  kind: 'small' | 'big' | 'duo' | 'ability' | 'twist';
  /** `ability`: teaches it. `twist`: changes it, and at most two twists of one ability count. */
  ability?: AbilityId;
  /** For `ability` too: it teaches a figure instead. */
  figure?: FigureId;
  effects: readonly Effect[];
}

export interface FightItemDef {
  id: ItemId;
  slot: 'element' | SelfSlot;
  onlyFor?: ElementId;
  /** Effects at levels 1 to 5. Each entry replaces the one before. */
  levels: readonly [readonly Effect[], readonly Effect[], readonly Effect[], readonly Effect[], readonly Effect[]];
  choices: Readonly<Record<3 | 5, readonly [readonly Effect[], readonly Effect[]]>>;
}

/** Every place in the sky points at a star; many places share one small star. Same input, same map. */
export interface FightSkyMap {
  stars: readonly { id: StarId; star: string; region: RegionId; x: number; y: number; fromBoss?: ChallengeId }[];
  /** They work in both directions. Every path starts at the Heart, which has id `heart` and is not in `stars`. */
  paths: readonly (readonly [StarId, StarId])[];
}
