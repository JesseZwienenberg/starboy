/**
 * What everything is worth. Together at most 156 points in the first 60 days, of a
 * sky with 413 stars: `game.test.ts` guards that it stays below 40%.
 */
import type { ChallengeId, HardeningId, ItemId } from '../contracts/index.ts';

export const POINTS = { start: 30, day: 1, milestone: 1, ordinary: 1, boss: 4, discovery: 1 } as const;
export const DUST = {
  /** For going from nothing to the end of a challenge; a record earns its share. */
  recordBoss: 40, recordOrdinary: 20, recordHeavier: 15,
  ordinary: 10, hardening: 20,
  /** Per hardening that was on together. */
  combination: 15,
  /** For every new step of the climb. */
  height: 15,
  daily: 25,
} as const;

/** How much more each step of the climb asks than the one before, as a share of the boss himself. */
export const HEIGHT_STEP = 0.04;

/** To the next level, from 1, 2, 3 and 4. */
export const LEVEL_COST = [10, 20, 30, 40] as const;
/** More at once would drown each other; the rest is found the next time. */
export const DISCOVERIES_AT_ONCE = 3;

export const ITEM_OF_CHALLENGE: Readonly<Record<ChallengeId, ItemId>> = {
  'tuesday-training': 'wet-towel', 'grocery-ride': 'bike-bag', 'broken-lift': 'last-banana', 'birthday-circle': 'grandmas-scarf',
  'moving-day': 'loose-lace', 'flat-pack': 'borrowed-pen', 'early-swim': 'spare-key', 'last-train': 'creased-ticket',
};

export const ITEM_OF_HARDENING: Readonly<Record<HardeningId, ItemId>> = {
  'fifth-set': 'fifth-ball', 'left-handed': 'left-glove', 'no-coaching': 'silent-whistle',
  headwind: 'wind-jacket', 'missed-aid-station': 'half-cup', heat: 'last-ice-cube',
  deadline: 'kitchen-timer', 'inner-critic': 'earplugs', 'small-desk': 'folding-table',
  'ninth-head': 'good-shoes', 'sick-teammate': 'cold-side', 'warm-hall': 'cardboard-fan',
};
