import type { LinkId } from '../parts.ts';
import type { RegionId, Share } from '../vocabulary.ts';
import type { PlayerStep } from './actions.ts';
import type { AbilityEffect } from './effects.ts';
import type { AbilityId, DamageType, ElementId, FigureId, ReactionId, Sign, StatusId, Ticks } from './vocabulary.ts';

/** What an ability is for. Stars and items refer to it, and the screens draw it as a sign. */
export type AbilityTag = 'strike' | 'spell' | 'defence' | 'heal' | 'status' | 'support' | 'heavy' | 'quick';

export interface AbilityDef {
  id: AbilityId;
  element: ElementId;
  tags: readonly AbilityTag[];
  /** Every ability in a loadout with figures has one. */
  sign?: Sign;
  cost: { breath?: number; focus?: number };
  cooldown: Ticks;
  /** Left out: 1. */
  charges?: number;
  /** Ticks into the turn at which it happens, 10 at most: for the picture only. Left out: at once. */
  cast?: Ticks;
  /** Share of fatigue its element gets. */
  fatigue: Share;
  steps: readonly PlayerStep[];
  /** Known from the start: two per element. The others come from a star. */
  known?: true;
}

export interface ElementDef {
  id: ElementId;
  region: RegionId;
  type: DamageType;
  /** What it passes on to the element after it in the row. */
  link: LinkId;
  /** In first place it decides the basic attack: its type, and what every hit brings along. */
  lead: { power: number; onHit: readonly PlayerStep[] };
  /** In last place it decides the burst. */
  burst: AbilityId;
}

/** Works on the one ability that receives it. `for` is ignored. */
export interface LinkDef {
  id: LinkId;
  gives: AbilityEffect;
}

export interface StatusDef {
  id: StatusId;
  type: DamageType;
  /** Build-up needed for one stack, before the resistance of the foe. */
  threshold: number;
  ticks: Ticks;
  maxStacks: number;
  /** Per stack, on the foe that has it. */
  perStack: {
    /** Damage per second, as a share of the ability power and power at the moment it started. */
    damage?: Share;
    /** The foe has this much less armor or resistance. */
    softens?: Share;
    /** His hits do this much less. */
    weakens?: Share;
    /** He is this much slower: less of his attack lands. */
    slows?: Share;
    /** Reactions with it are this much stronger. */
    enriches?: Share;
  };
}

/** Two statuses on one foe that meet. Both are used up. Every pair has one, so fifteen in all. */
export interface ReactionDef {
  id: ReactionId;
  of: readonly [StatusId, StatusId];
  steps: readonly PlayerStep[];
}

/**
 * A figure, for the player a Sterrenbeeld: two to four signs in a row. The player carries three and always sees them. It is made when the last
 * moves, the current one included, spell the recipe; the end of one figure may be the beginning of the next.
 * A figure that was made goes dark until another one is made, or `FIGURE_DARK` turns have passed.
 */
export interface FigureDef {
  id: FigureId;
  recipe: readonly [Sign, Sign, ...Sign[]];
  /** What the finishing move gets, like a link. `for` is ignored. */
  gives: AbilityEffect;
  /** Known from the start. The others come from a star, a boss or an item. */
  known?: true;
}
export const FIGURES_CARRIED = 3;
export const FIGURE_DARK = 5;
