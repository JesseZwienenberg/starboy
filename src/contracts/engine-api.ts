import type { AttemptInput, AttemptLog, AttemptResult } from './attempt.ts';
import type { Build, Loadout } from './build.ts';
import type { BossDef, ChallengeDef } from './challenge.ts';
import type { Explanation } from './explanation.ts';
import type { ItemDef, MomentItem, OwnedItem } from './items.ts';
import type { PartDef } from './parts.ts';
import type { BigStarDef, DuoStarDef, SkyMap, SmallStarKindDef } from './sky.ts';
import type { HardeningId, Share } from './vocabulary.ts';

/** All data a build can point at. */
export interface Catalog {
  parts: readonly PartDef[];
  sky: SkyMap;
  smallKinds: readonly SmallStarKindDef[];
  bigStars: readonly BigStarDef[];
  duoStars: readonly DuoStarDef[];
  items: readonly ItemDef[];
}

/** What `src/engine` exports. Everything is pure and synchronous. */
export interface Engine {
  /** Goes up when an outcome can change; the player then gets all points back. */
  readonly rulesVersion: number;
  /** Only the outcome, for searching through thousands of builds. */
  run(input: AttemptInput): AttemptResult;
  /** The same outcome with everything that happened. */
  runWithLog(input: AttemptInput): AttemptLog;
  explain(input: AttemptInput, previous?: PreviousAttempt): Explanation;
  /** Looks everything up. Stars, items and moments that no longer exist are skipped. */
  resolveBuild(build: Build, catalog: Catalog, owned: OwnedThings): Loadout;
  withHardenings(boss: BossDef, on: readonly HardeningId[]): ChallengeDef;
}

export interface OwnedThings {
  items: readonly OwnedItem[];
  moments: readonly MomentItem[];
}

export interface PreviousAttempt {
  input: AttemptInput;
  /** The furthest ever on this challenge before this attempt. */
  best: Share;
}

/** The same motor in a worker, for work that would hold up the screen. */
export interface EngineWorker {
  explain(input: AttemptInput, previous?: PreviousAttempt): Promise<Explanation>;
  runMany(inputs: readonly AttemptInput[]): Promise<readonly AttemptResult[]>;
  /**
   * Whether a fixed, repeatable search finds a winning build in `candidates` tries.
   * Used to check the Star of the Day before it is shown. The build itself stays inside.
   */
  canBeWon(challenge: ChallengeDef, means: Means, candidates: number): Promise<boolean>;
}

/** What the player has to build with. */
export interface Means {
  catalog: Catalog;
  points: number;
  owned: OwnedThings;
}
