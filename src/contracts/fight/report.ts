/** What the result screen can tell. Facts only; the sentences are in `src/content`. */
import type { Share } from '../vocabulary.ts';
import type { FightResult } from './fight.ts';
import type { AbilityId, AttackId, DamageType, DefenceLayer, ElementId, FigureId, ReactionId, Ticks } from './vocabulary.ts';

export interface AttackReport {
  attack: AttackId;
  times: number;
  answered: number;
  /** Life lost to it. */
  cost: number;
  /** An answer was ready but not used, this many times. */
  couldAnswer: number;
  stopped: Readonly<Partial<Record<DefenceLayer, number>>>;
}

/** The one thing that mattered most. `without`: how the same commands end without it, which is the proof. */
export type FightCause =
  | { cause: 'attack'; attack: AttackId; answer: 'notReady' | 'notUsed' | 'none' }
  /** This layer hardly did anything against this boss. */
  | { cause: 'layerIgnored'; layer: DefenceLayer; attack: AttackId }
  | { cause: 'resisted'; type: DamageType; share: Share }
  | { cause: 'outOfBreath'; ticks: Ticks }
  | { cause: 'tired'; element: ElementId; fatigue: Share }
  | { cause: 'chainRarely'; share: Share }
  /** Turns per figure that was made: far too many. */
  | { cause: 'figuresRarely'; turns: number }
  /** Share of the damage that he saw through, or that bounced off. */
  | { cause: 'readRepeats'; share: Share }
  | { cause: 'absorbed'; share: Share }
  | { cause: 'openingMissed'; attack: AttackId; times: number }
  | { cause: 'tooSlow'; reached: Share };

export interface FightReport {
  result: FightResult;
  main: FightCause & { without?: FightResult };
  others: readonly FightCause[];
  attacks: readonly AttackReport[];
  damage: readonly { ability: AbilityId | 'basic' | 'status'; amount: number; uses: number }[];
  reactions: readonly { reaction: ReactionId; times: number }[];
  fullChains: number;
  figures?: readonly { figure: FigureId; times: number }[];
  /** Life, shield and life of the boss every second, for the line on the result screen. */
  line: readonly { hp: Share; shield: Share; boss: Share }[];
}
