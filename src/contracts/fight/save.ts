import type { ChallengeProgress, MonthlyBuild, PastAttempt, SaveState } from '../save.ts';
import type { ChallengeId, DayKey } from '../vocabulary.ts';
import type { OpponentDef } from './boss.ts';
import type { FightBuild, SavedFightBuild } from './build.ts';
import type { FightResult, TimedCommand } from './fight.ts';
import type { AttackId } from './vocabulary.ts';

/** Becomes `SAVE_VERSION` in the pull request that brings the migration. */
export const FIGHT_SAVE_VERSION = 2;

/** Loadouts change with the data, so a replay is only offered while `rulesVersion` is the same. */
export interface PastFight {
  build: FightBuild;
  opponent: OpponentDef;
  commands: readonly TimedCommand[];
  result: FightResult;
  rulesVersion: number;
}

export interface FightProgress extends Omit<ChallengeProgress, 'previous'> {
  previous?: PastFight;
  /** Attacks the player has met. The file on a boss fills up by fighting him. */
  seen: readonly AttackId[];
}

/**
 * The migration keeps every point, item, day, win and discovery. All points come
 * back; old builds become `archive`, readable but no longer playable.
 */
export interface FightSaveState extends Omit<SaveState, 'current' | 'builds' | 'challenges' | 'daily' | 'monthlyBuilds'> {
  current: FightBuild;
  builds: readonly SavedFightBuild[];
  challenges: Readonly<Record<ChallengeId, FightProgress>>;
  daily?: { day: DayKey; opponent: OpponentDef; won: boolean };
  monthlyBuilds: readonly { month: string; rulesVersion: number; build: FightBuild }[];
  archive?: { monthlyBuilds: readonly MonthlyBuild[]; attempts: readonly PastAttempt[] };
}
