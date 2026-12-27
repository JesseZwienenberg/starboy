import type { Share } from '../vocabulary.ts';
import type { FightLoadout, FightSource, Slot } from './build.ts';
import type { Fork, OpponentDef } from './boss.ts';
import type {
  AbilityId, AilmentId, AttackId, DamageType, DefenceLayer, ElementId, FigureId, FoeId, Sign, ReactionId, StatusId, Ticks,
} from './vocabulary.ts';

/** What the player does. */
export type Command =
  /** One move a turn, given while `turn.choosing`. What is not possible is refused, and the turn does not begin. */
  | { do: 'ability'; slot: Slot }
  | { do: 'dodge' }
  | { do: 'burst' }
  /** The move of a turn in which the player only catches breath. Giving no move is the same. */
  | { do: 'rest' }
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
  /** What it costs right now, with what the element before it passes on. */
  cost: { breath: number; focus: number };
  /** Only in a fight with figures. */
  shape?: MoveShape;
  /** Turns in which he still sees through it: used again before that, it does less. For a boss with `readsRepeats`. */
  read?: number;
}

/** What a move would add to the figures, were it made now. */
export interface MoveShape {
  /** What it counts as. Usually one; all four for what may be anything. */
  signs: readonly Sign[];
  /** The figures it would finish. */
  finishes: readonly FigureId[];
}

export interface FoeState {
  id: FoeId;
  hp: number;
  maxHp: number;
  balance: Share;
  brokenFor: Ticks;
  openFor: Ticks;
  /** While he stands ready, abilities that hit him add to `stored`: extra damage in his next attack. */
  readyFor: Ticks;
  stored: number;
  /** How long the armor he put on himself still lasts. Out of balance he loses it. Left out: he has none. */
  platedFor?: Ticks;
  /** His next blow does this much less. Left out: nothing. */
  weakened?: Share;
  statuses: readonly { status: StatusId; stacks: number; ticks: Ticks }[];
  /** How close the next stack is, for every status that has begun to build up. */
  buildUp: Readonly<Partial<Record<StatusId, Share>>>;
}

/**
 * Why a blow is as hard as it is. Damage before any defence, all its hits together:
 * `total` is `usual + grown + stored + exposed - weakened - spared`.
 */
export interface Blow {
  attack: AttackId;
  usual: number;
  /** By every turn that went by. */
  grown: number;
  /** What the player gave him: a hit that was too big, a move he saw coming, or hitting him while he stood ready. */
  stored: number;
  exposed: number;
  /** By a figure or by drowsiness. */
  weakened: number;
  /** What nobody can step aside for is never more than a share of all life: this is what that took off. */
  spared: number;
  total: number;
}

/**
 * An attack that is coming, soonest first: the one of this turn and the next ones. While he gathers for the first
 * one, `lands` is further away than this turn, and nothing else comes before it.
 */
export interface ComingAttack {
  /** Only in a fight with figures, and only for the attack of this turn. */
  blow?: Blow;
  attack: AttackId;
  foe: FoeId;
  /** Ticks until its first hit. */
  lands: Ticks;
  /** For a later turn: only the order is certain. */
  planned: boolean;
  /** It may still become another one: what he looks at, and what he then does. `attack` is what it would be now. */
  fork?: Fork & { otherwise: AttackId };
}

/** Everything the screens may show. A new object every step; never changed afterwards. */
export interface FightState {
  tick: Ticks;
  /**
   * The turn that is going on, counted from 1. While `choosing` the move for it can still be given, with the
   * next step: the screens stop the clock then.
   */
  turn: { number: number; choosing: boolean };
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
  /** How long an ordinary dodge lasts: the whole turn. */
  dodgeTicks: Ticks;
  evadeFor: Ticks;
  guardFor: Ticks;
  /** Ticks until the next move can be given. */
  busyFor: Ticks;
  /** In the order of the row. */
  elements: readonly { element: ElementId; fatigue: Share; slots: readonly [SlotState, SlotState] }[];
  chain: { steps: number; /** Place that is lit now. */ next?: 0 | 1 | 2 | 3; /** Also lit, for a chain that runs both ways or may skip. */ also: readonly (0 | 1 | 2 | 3)[]; ticks: Ticks };
  burst: Share;
  /** Only in a fight with figures. `signs`: what the last three moves count as, oldest first. */
  signs?: readonly (readonly Sign[])[];
  /** Only in a fight with figures: the moves that are not abilities. */
  shapes?: Readonly<Record<'dodge' | 'rest' | 'burst', MoveShape>>;
  /** `missing`: signs still needed after the moves so far. `dark`: turns until it can be made again. */
  figures?: readonly { figure: FigureId; missing: readonly Sign[]; dark: number }[];
  ailments: readonly { ailment: AilmentId; ticks: Ticks }[];
  buffs: readonly { id: string; stacks: number; ticks: Ticks }[];
  foes: readonly FoeState[];
  target: FoeId;
  coming: readonly ComingAttack[];
  result?: FightResult;
}

export type FightEvent =
  | { type: 'used'; ability: AbilityId; slot: Slot | 'burst'; linked: boolean }
  /**
   * A new turn has begun: the first event of the step that carries the move. The `windup` of his attack follows
   * right after it; the state shows that attack already while the player chooses.
   */
  | { type: 'turn'; number: number }
  | { type: 'rested'; breath: number }
  | { type: 'refused'; slot: Slot; why: NotNow }
  /** `ability`: or 'basic', 'reaction', 'burst-…', or 'status' for damage over time, which comes once a turn. */
  | { type: 'damage'; to: FoeId; amount: number; damage: DamageType; crit: boolean; ability?: AbilityId; resisted: 'weak' | 'normal' | 'strong'; /** He saw it coming. */ read?: true; /** What `absorbsEachMove` took off. */ absorbed?: number }
  /** For an attack he gathers for: only in the turn in which it lands. */
  | { type: 'windup'; attack: AttackId; foe: FoeId; lands: Ticks }
  /** Every hit gives its own `answered` or `hurt`, and a guarded one gives both. `stopped`: damage it saved. */
  | { type: 'answered'; attack: AttackId; how: 'evaded' | 'guarded' | 'interrupted'; byMeter?: true; stopped?: number }
  /** `stopped`: what each layer took away. */
  | { type: 'hurt'; attack: AttackId; damage: DamageType; hp: number; stopped: Readonly<Partial<Record<DefenceLayer, number>>> }
  /** Only in a fight with figures. As his attack begins: why it is as hard as it is, after the move of this turn. */
  | ({ type: 'blow' } & Blow)
  /** Only in a fight with figures. Life that went without a blow, once a turn: `delayed` from earlier hits, the rest from ailments and the own build. */
  | { type: 'seeped'; hp: number; delayed: number }
  | { type: 'healed'; hp: number }
  | { type: 'shieldBroken' } | { type: 'shieldBack' }
  | { type: 'status'; status: StatusId; foe: FoeId; stacks: number }
  | { type: 'reaction'; reaction: ReactionId; foe: FoeId }
  | { type: 'broken'; foe: FoeId }
  | { type: 'opening'; foe: FoeId; ticks: Ticks }
  | { type: 'chain'; steps: number } | { type: 'chainFull' } | { type: 'chainLost' }
  | { type: 'figure'; figure: FigureId }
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
