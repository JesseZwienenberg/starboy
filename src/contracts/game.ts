/**
 * The rules around the motor: what there is to play, and what playing earns.
 * `src/game` implements `GameRules`; `src/ui` is the only one who calls it and
 * keeps the state. Every function is pure: a state goes in, a new one comes out.
 */
import type { AttemptLog } from './attempt.ts';
import type { Build, PartRow, PointColor, StarterBuild } from './build.ts';
import type { BossDef, ChallengeDef } from './challenge.ts';
import type { DayFacts, DayPointColor } from './day.ts';
import type { Catalog, EngineWorker } from './engine-api.ts';
import type { OwnedItem } from './items.ts';
import type { DiscoveryDef, EarnedReward } from './progress.ts';
import type { SaveState } from './save.ts';
import type { ChallengeId, DayKey, HardeningId } from './vocabulary.ts';

export interface GameData {
  /** With the whole sky, also the stars that unbeaten bosses still hold. */
  catalog: Catalog;
  /** In the order in which they suit a growing build. All are open from the start. */
  bosses: readonly BossDef[];
  /** In the order in which they teach. */
  ordinary: readonly ChallengeDef[];
  starters: readonly StarterBuild[];
  discoveries: readonly DiscoveryDef[];
  /**
   * The very first challenge, with two parts and no stars. It is narrowly lost
   * with `row` and won when the first two parts of `row` change places.
   */
  opening: { challenge: ChallengeDef; row: PartRow };
}

export interface FinishedAttempt {
  build: Build;
  /** As it was played, so with hardenings. */
  challenge: ChallengeDef;
  hardenings: readonly HardeningId[];
  /** The step of the climb it was played on. Left out: none. */
  height?: number;
  log: AttemptLog;
}

export interface Outcome {
  state: SaveState;
  /** What to celebrate, most important first. Empty when nothing was earned. */
  earned: readonly EarnedReward[];
}

export interface GameRules {
  readonly data: GameData;
  /** Before the first tap: no points yet. */
  newGame(today: DayKey): SaveState;
  /** The points to begin with, after the opening. Giving them twice does nothing. */
  giveStart(state: SaveState): Outcome;

  /** Points of each colour that `build` (left out: the current one) does not use. Never below zero. */
  pointsLeft(state: SaveState, build?: Build): Readonly<Record<PointColor, number>>;
  dustLeft(state: SaveState): number;
  /** Dust for the next level, or nothing at level 5. */
  nextLevelCost(item: OwnedItem): number | undefined;

  /** Days whose point is still waiting, oldest first, today included. */
  waitingDays(state: SaveState, today: DayKey): readonly DayKey[];
  /** Does nothing for a day that already has its point. */
  recordDay(state: SaveState, facts: DayFacts, color: DayPointColor): Outcome;

  /** Progress, records, wins, dust, items and discoveries, and keeps it as the previous attempt. */
  finishAttempt(state: SaveState, attempt: FinishedAttempt): Outcome;

  /**
   * The climb: a beaten boss can always be tried one step heavier than the highest
   * step he was beaten on. It never ends. Nothing while he has not been beaten.
   */
  nextHeight(state: SaveState, boss: ChallengeId): number | undefined;
  /** The boss with these hardenings, on this step of the climb. Step 0 is the boss himself. */
  heavier(boss: BossDef, hardenings: readonly HardeningId[], height: number): ChallengeDef;

  /** The Star of the Day, checked against what the player has. Keeps the one already in `state` for `today`. */
  withDaily(state: SaveState, today: DayKey, worker: EngineWorker): Promise<SaveState>;
}
