import type { MomentItem, OwnedItem } from '../items.ts';
import type { HardeningId } from '../vocabulary.ts';
import type { AbilityDef, ElementDef, FigureDef, LinkDef, ReactionDef, StatusDef } from './abilities.ts';
import type { FightBossDef, OpponentDef } from './boss.ts';
import type { FightBuild, FightItemDef, FightLoadout, FightSkyMap, FightStarDef } from './build.ts';
import type { Fight, FightInput, FightResult, TimedCommand } from './fight.ts';
import type { FightReport } from './report.ts';
import type { StatChange, StatDef, StatSheet } from './stats.ts';
import type { FigureId } from './vocabulary.ts';

export interface FightCatalog {
  stats: readonly StatDef[];
  elements: readonly ElementDef[];
  abilities: readonly AbilityDef[];
  links: readonly LinkDef[];
  statuses: readonly StatusDef[];
  reactions: readonly ReactionDef[];
  figures?: readonly FigureDef[];
  sky: FightSkyMap;
  stars: readonly FightStarDef[];
  items: readonly FightItemDef[];
  /** Points have no colours yet: every small star counts as it is written. */
  plainPoints?: true;
}

export interface FightOwned {
  items: readonly OwnedItem[];
  moments: readonly MomentItem[];
  /** Figures that were earned, next to those known from the start and those a star teaches. */
  figures?: readonly FigureId[];
}

/** What the engine exports. Pure: no clock, no chance, no DOM. */
export interface FightEngine {
  readonly rulesVersion: number;
  start(input: FightInput): Fight;
  /** The whole fight again from its commands. */
  replay(input: FightInput, commands: readonly TimedCommand[]): Fight;
  report(input: FightInput, commands: readonly TimedCommand[]): FightReport;
  /** Skips stars, items and abilities that no longer exist or are not learned. */
  resolve(build: FightBuild, catalog: FightCatalog, owned: FightOwned): FightLoadout;
  /** The sheet at the start of a fight. Effects with a condition count when it holds at that moment. */
  sheet(loadout: FightLoadout): StatSheet;
  /** What changes between two loadouts. It takes no opponent on purpose. */
  compare(before: FightLoadout, after: FightLoadout): readonly StatChange[];
  withHardenings(boss: FightBossDef, on: readonly HardeningId[]): OpponentDef;
}

/** A fixed build for the playable proof, before there is a sky. */
export interface TrialBuild {
  id: string;
  loadout: FightLoadout;
}

/** A player made of rules, for the gate, the Star of the Day and the tests. Never offered to the player. */
export interface BotStyle {
  /** Whether it saves its answers for announced attacks. */
  answers: boolean;
  /** Whether it follows the chain. */
  chains: boolean;
  /** Whether it looks at the turns after this one: what to save, and where the chain should be by then. */
  ahead: boolean;
}

export interface FightWorker {
  report(input: FightInput, commands: readonly TimedCommand[]): Promise<FightReport>;
  playMany(inputs: readonly FightInput[], style: BotStyle): Promise<readonly FightResult[]>;
}
