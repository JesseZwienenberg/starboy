import type { Named } from '../texts.ts';
import type { ChallengeId, ItemId, StarterBuildId } from '../vocabulary.ts';
import type { FightRule, Sees } from './boss.ts';
import type { FightCause, FightReport } from './report.ts';
import type { StatId } from './stats.ts';
import type { AbilityId, AilmentId, AttackId, DamageType, DefenceLayer, FigureId, ReactionId, Sign, StatusId } from './vocabulary.ts';

/** Comes next to the existing `Texts`. Every id in the data has a text. */
export interface FightTexts {
  stats: Readonly<Record<StatId, Named>>;
  layers: Readonly<Record<DefenceLayer, Named>>;
  damageTypes: Readonly<Record<DamageType, Named>>;
  statuses: Readonly<Record<StatusId, Named>>;
  ailments: Readonly<Record<AilmentId, Named>>;
  reactions: Readonly<Record<ReactionId, Named>>;
  /** Comes with the second proof, like `signs` and `sees`. */
  figures?: Readonly<Record<FigureId, Named>>;
  signs?: Readonly<Record<Sign, Named>>;
  /** As the beginning of a sentence: "Als je net sloeg". */
  sees?(sees: Sees): string;
  /** By the id of the `FightStarDef`. `line` says in one sentence what changes, and for a big star also its price. */
  stars?: Readonly<Record<string, Named>>;
  items?: Readonly<Record<ItemId, Named>>;
  starters?: Readonly<Record<StarterBuildId, Named>>;
  /** What a boss says when he changes: one for every phase after the first. `line` tells what is different now. */
  turningPoints?: Readonly<Record<ChallengeId, readonly Named[]>>;
  abilities: Readonly<Record<AbilityId, Named>>;
  /** `call`: two or three words on screen during the windup. `tip`: what the file on the boss says once seen. */
  attacks: Readonly<Record<AttackId, Named & { call: string; tip: string }>>;
  fightRule(rule: FightRule): Named;
  cause(cause: FightCause): string;
  headline(report: FightReport): string;
}
