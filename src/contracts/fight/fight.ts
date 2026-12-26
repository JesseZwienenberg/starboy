import type { Share } from '../vocabulary.ts';
import type { FightLoadout, FightSource, Slot } from './build.ts';
import type { OpponentDef } from './boss.ts';
import type {
  AbilityId, AilmentId, AttackId, DamageType, DefenceLayer, ElementId, FoeId, ReactionId, StatusId, Ticks,
} from './vocabulary.ts';

/** What the player does. */
export type Command =
  /** Asked too early, it waits as the one next thing to do. Asking something else replaces it. */
  | { do: 'ability'; slot: Slot }
  | { do: 'dodge' }
  | { do: 'burst' }
  | { do: 'target'; foe: FoeId }
  | { do: 'giveUp' };

export interface TimedCommand {
  tick: Ticks;
  command: Command;
}

/** The same loadout, opponent and commands give the same fight on every device. */
export interface FightInput {
  loadout: FightLoadout;
  opponent: OpponentDef;
}

/** Why an ability cannot be used right now. */
export type NotNow = 'cooldown' | 'breath' | 'focus' | 'locked' | 'out';

export interface SlotState {
  ability: AbilityId;
  /** Ticks until it can be used again. */
  wait: Ticks;
  charges: number;
  notNow?: NotNow;
  lockedFor?: Ticks;
  /** The price right now, with what the neighbour passes on. */
  cost?: { breath: number; focus: number };
}

export interface FoeState {
  id: FoeId;
  hp: number;
  maxHp: number;
  balance: Share;
  brokenFor: Ticks;
  openFor: Ticks;
  /** While he stands ready (`returnsWhileReady`), and what he has stored for his next attack. */
  readyFor?: Ticks;
  stored?: number;
  statuses: readonly { status: StatusId; stacks: number; ticks: Ticks }[];
  /** How close the next stack is, for every status that has begun to build up. */
  buildUp: Readonly<Partial<Record<StatusId, Share>>>;
}

/** An attack that is coming, soonest first. */
export interface ComingAttack {
  attack: AttackId;
  foe: FoeId;
  /** Ticks until its first hit. */
  lands: Ticks;
  /** Not yet winding up: only the order is certain. */
  planned: boolean;
}

/** Everything the screens may show. A new object every step; never changed afterwards. */
export interface FightState {
  tick: Ticks;
  timeLeft: Ticks;
  phase: number;
  hp: number; maxHp: number;
  shield: number; maxShield: number;
  /** Damage still dripping in. */
  delayed: number;
  breath: number; maxBreath: number;
  focus: number; maxFocus: number;
  critMeter: Share;
  evasionMeter: Share;
  dodges: number;
  nextDodge: Ticks;
  evadeFor: Ticks;
  /** How long a plain dodge lasts. */
  dodgeTicks?: Ticks;
  guardFor: Ticks;
  /** Time in which nothing new can be started. */
  busyFor: Ticks;
  waiting?: Command;
  /** In the order of the row. */
  elements: readonly { element: ElementId; fatigue: Share; slots: readonly [SlotState, SlotState] }[];
  chain: { steps: number; /** Place that is lit now. */ next?: 0 | 1 | 2 | 3; ticks: Ticks };
  burst: Share;
  ailments: readonly { ailment: AilmentId; ticks: Ticks }[];
  buffs: readonly { id: string; stacks: number; ticks: Ticks }[];
  foes: readonly FoeState[];
  target: FoeId;
  coming: readonly ComingAttack[];
  result?: FightResult;
}

export type FightEvent =
  | { type: 'used'; ability: AbilityId; slot: Slot | 'burst'; linked: boolean }
  | { type: 'refused'; slot: Slot; why: NotNow }
  | { type: 'damage'; to: FoeId; amount: number; damage: DamageType; crit: boolean; ability?: AbilityId; resisted: 'weak' | 'normal' | 'strong' }
  | { type: 'windup'; attack: AttackId; foe: FoeId; lands: Ticks }
  | { type: 'answered'; attack: AttackId; how: 'evaded' | 'guarded' | 'interrupted' }
  /** `stopped`: what each layer took away. */
  | { type: 'hurt'; attack: AttackId; damage: DamageType; hp: number; stopped: Readonly<Partial<Record<DefenceLayer, number>>> }
  | { type: 'healed'; hp: number }
  | { type: 'shieldBroken' } | { type: 'shieldBack' }
  | { type: 'status'; status: StatusId; foe: FoeId; stacks: number }
  | { type: 'reaction'; reaction: ReactionId; foe: FoeId }
  | { type: 'broken'; foe: FoeId }
  | { type: 'opening'; foe: FoeId; ticks: Ticks }
  | { type: 'chain'; steps: number } | { type: 'chainFull' } | { type: 'chainLost' }
  | { type: 'locked'; slot: Slot; ticks: Ticks }
  | { type: 'ailment'; ailment: AilmentId; ticks: Ticks }
  | { type: 'triggered'; source: FightSource }
  | { type: 'phase'; phase: number }
  | { type: 'fell'; foe: FoeId }
  | { type: 'end'; result: FightResult };

export interface FightResult {
  won: boolean;
  /** Share of all life of the boss taken away; 1 when won. The best ever is kept, as before. */
  reached: Share;
  /** 0 when lost. */
  hpLeft: Share;
  ticks: Ticks;
  why: 'won' | 'fell' | 'timeUp' | 'gaveUp';
}

/** A fight in progress. The screens call `step` ten times a second, and not at all while paused. */
export interface Fight {
  readonly state: FightState;
  /** Commands that were taken, for the replay and the report. */
  readonly commands: readonly TimedCommand[];
  step(commands?: readonly Command[]): readonly FightEvent[];
}
