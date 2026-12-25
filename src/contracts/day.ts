/** Everything about a day in real life comes in through `DaySource`. See docs/KOPPELING.md. */
import type { PointColor } from './build.ts';
import type { DayKey, RegionId, Timestamp } from './vocabulary.ts';

export const ACTIVITY_IDS = [
  'padel', 'running', 'swimming', 'crossfit', 'rest', 'cooking', 'project', 'together', 'outing',
] as const;
export type ActivityId = (typeof ACTIVITY_IDS)[number];

export type DayPointColor = Exclude<PointColor, 'plain'>;

export const ACTIVITY_COLOR = {
  padel: 'padel',
  running: 'running',
  swimming: 'swimming',
  crossfit: 'crossfit',
  rest: 'sleep',
  cooking: 'food',
  project: 'white',
  together: 'white',
  outing: 'white',
} as const satisfies Record<ActivityId, 'white' | RegionId>;

/** What is known about one day. Never how much, how long or how well. */
export interface DayFacts {
  day: DayKey;
  activities: readonly ActivityId[];
}

export interface DaySource {
  /** Facts for the days from `from` up to and including `to`. Days without facts are left out. */
  read(from: DayKey, to: DayKey): Promise<readonly DayFacts[]>;
}

/** The only source in this version: the player taps what they did. */
export interface ManualDaySource extends DaySource {
  record(facts: DayFacts): Promise<void>;
}

/** The only way to know the time. Tests bring their own. */
export interface Clock {
  now(): Timestamp;
  /** The day it is for the player, in the phone's time zone. */
  today(): DayKey;
}
