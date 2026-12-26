import type { PartId } from '../vocabulary.ts';

/** The fight runs in steps of a tenth of a second. Every duration in data is in ticks. */
export const TICKS_PER_SECOND = 10;
export type Ticks = number;
/**
 * A fight goes in turns that all last this long: first the move of the player (from tick 0), then one basic
 * attack (about 12), then the one attack of the boss (from 20, its last hit at 30 at the latest), then quiet.
 */
export const TICKS_PER_TURN: Ticks = 40;

/** What the player calls an element. The ids are those of the old parts, so saved games stay readable. */
export type ElementId = PartId;

/** Every element has its own type. Bosses use the same six. */
export const DAMAGE_TYPES = ['impact', 'fire', 'water', 'venom', 'dream', 'spice'] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

/** What a damage type leaves behind on a foe once it has built up far enough. One per type, in the same order. */
export const STATUS_IDS = ['cracked', 'burning', 'soaked', 'poisoned', 'drowsy', 'seasoned'] as const;
export type StatusId = (typeof STATUS_IDS)[number];

/** What a boss can do to the player. */
export const AILMENT_IDS = ['bleeding', 'scorched', 'chilled', 'heavy', 'doubt', 'exposed'] as const;
export type AilmentId = (typeof AILMENT_IDS)[number];

/** The layers that stand between an attack and your life, in the order in which a hit meets them. */
export const DEFENCE_LAYERS = ['evasion', 'guard', 'armor', 'resist', 'delay', 'shield'] as const;
export type DefenceLayer = (typeof DEFENCE_LAYERS)[number];

/** Breath comes back by itself. Focus only comes from doing things well. */
export type Resource = 'breath' | 'focus';

/**
 * What kind of move something is: Uithaal, List, Dekking, Rust. Every move has exactly one, dodging (`guard`) and
 * resting (`breathe`) too. The burst counts as whichever is needed. Figures are written in these.
 */
export const SIGNS = ['strike', 'craft', 'guard', 'breathe'] as const;
export type Sign = (typeof SIGNS)[number];

/** Ids in data files. They end up in saved games: never rename or reuse one. */
export type AbilityId = string;
export type TwistId = string;
export type ReactionId = string;
export type FigureId = string;
export type AttackId = string;
export type FoeId = string;
