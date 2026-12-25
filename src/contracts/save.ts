import type { AttemptResult } from './attempt.ts';
import type { Build, PointColor, SavedBuild } from './build.ts';
import type { ChallengeDef } from './challenge.ts';
import type { ActivityId, DayPointColor } from './day.ts';
import type { MomentItem, OwnedItem } from './items.ts';
import type { ChallengeId, DayKey, DiscoveryId, HardeningId, Share, Timestamp } from './vocabulary.ts';

/** Goes up with every change to the shape of `SaveState`, together with a migration. */
export const SAVE_VERSION = 1;

/** An attempt is never stored tick by tick: running it again gives the same log. */
export interface PastAttempt {
  build: Build;
  /** With hardenings and all, so it can be run again even if the data has changed. */
  challenge: ChallengeDef;
  result: AttemptResult;
  rulesVersion: number;
}

export interface ChallengeProgress {
  best: Share;
  /** Points already given for these shares. */
  milestones: readonly Share[];
  won: boolean;
  /** Each set of hardenings this boss was beaten with, ids sorted. */
  hardeningsBeaten: readonly (readonly HardeningId[])[];
  /** The highest step of the climb this boss was beaten on. Left out: none yet. */
  height?: number;
  /**
   * How far the player came in heavier versions not beaten yet: sorted hardening
   * ids joined with `+`, or `height` for the next step of the climb.
   */
  heavierBest?: Readonly<Record<string, Share>>;
  /** The faint line behind the next result. */
  previous?: PastAttempt;
}

export interface Settings {
  music: boolean;
  sound: boolean;
  /** `system` follows the phone. */
  motion: 'system' | 'calm' | 'full';
  explanations: boolean;
  /** How fast the last attempt was watched. Left out: 1. */
  speed?: 1 | 2 | 4;
}

export interface MonthlyBuild {
  /** `YYYY-MM` */
  month: string;
  rulesVersion: number;
  build: Build;
}

export interface SaveState {
  version: number;
  rulesVersion: number;
  /**
   * Everything ever earned; it only grows. What is left to spend follows from
   * the build or the items in use, so taking something back can never lose any.
   */
  pointsEarned: Readonly<Partial<Record<PointColor, number>>>;
  dustEarned: number;
  /** The first day played. Every day since then without an entry in `days` still has its point waiting. */
  firstDay: DayKey;
  /** What the player tapped for a day and the colour they picked for its point. */
  days: Readonly<Record<DayKey, { activities: readonly ActivityId[]; color: DayPointColor }>>;
  current: Build;
  builds: readonly SavedBuild[];
  items: readonly OwnedItem[];
  moments: readonly MomentItem[];
  challenges: Readonly<Record<ChallengeId, ChallengeProgress>>;
  /**
   * Only the last one; missed days are not kept or counted. The challenge is kept
   * because it was checked against what the player had that morning.
   */
  daily?: { day: DayKey; challenge: ChallengeDef; won: boolean };
  /** What the player is working on, so the next attempt is one tap away. */
  target?: {
    challenge: ChallengeId;
    hardenings: readonly HardeningId[];
    /** On the open step of the climb. */
    climbing?: boolean;
  };
  discoveries: readonly DiscoveryId[];
  /** Ideas already introduced, so each is explained once. */
  introduced: readonly string[];
  monthlyBuilds: readonly MonthlyBuild[];
  settings: Settings;
}

/** The file made by exporting. */
export interface SaveFile {
  app: 'starboy';
  exportedAt: Timestamp;
  state: SaveState;
}

export type ImportProblem = 'notAStarboyFile' | 'damaged' | 'fromNewerVersion';

export interface SaveStore {
  /** Migrated to `SAVE_VERSION`. Nothing for a new player. */
  load(): Promise<SaveState | undefined>;
  /** All or nothing: when it fails, the previous state is still there. */
  save(state: SaveState): Promise<void>;
  exportFile(): Promise<SaveFile>;
  /** Checks and migrates first. On a problem nothing changes. */
  importFile(text: string): Promise<{ ok: true; state: SaveState } | { ok: false; problem: ImportProblem }>;
}
