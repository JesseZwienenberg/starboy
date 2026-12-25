/** The four forces, in the order every `ForceVec` uses. */
export const FORCES = ['strength', 'tempo', 'breath', 'focus'] as const;
export type Force = (typeof FORCES)[number];

/** One number per force, in the order of `FORCES`. */
export type ForceVec = readonly [strength: number, tempo: number, breath: number, focus: number];

/** The parts of the motor. A new part starts with an id here. */
export const PART_IDS = ['vibora', 'diesel', 'swimmer', 'smith', 'sleeper', 'cook'] as const;
export type PartId = (typeof PART_IDS)[number];

/** The areas of the sky, in the order they go around the Heart. Padel and sleep touch, for their duo star. */
export const REGION_IDS = ['padel', 'running', 'swimming', 'crossfit', 'food', 'sleep'] as const;
export type RegionId = (typeof REGION_IDS)[number];

/**
 * A share between 0 and 1. Fatigue, Reserve left and distance covered are all
 * shares in the contracts; only the screens turn them into percentages.
 */
export type Share = number;

/**
 * Ids of things that live in data files. They end up in saved games, so an id
 * is never renamed and never reused for something else.
 */
export type StarId = string;
export type SmallStarKindId = string;
export type BigStarId = string;
export type DuoStarId = string;
export type ItemId = string;
export type ChallengeId = string;
export type HardeningId = string;
export type DiscoveryId = string;
export type StarterBuildId = string;

/** The four bosses of the first version. More bosses need data only, not a change here. */
export const FIRST_BOSS_IDS = ['tennis-player', 'the-wall', 'empty-page', 'eight-headed'] as const;

/** A local calendar day, `YYYY-MM-DD`. */
export type DayKey = string;

/** Milliseconds since 1970, as `Date.now()` gives them. */
export type Timestamp = number;
