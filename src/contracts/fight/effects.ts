/** Everything that changes a fighter for good or for a while: stars, items, links and buffs. */
import type { Share } from '../vocabulary.ts';
import type { PlayerStep } from './actions.ts';
import type { AbilityTag } from './abilities.ts';
import type { StatId } from './stats.ts';
import type { AbilityId, DamageType, DefenceLayer, ElementId, FigureId, Sign, StatusId, Ticks } from './vocabulary.ts';

/** All given conditions must hold. Left out means always. */
export interface When {
  hpBelow?: Share;
  hpAbove?: Share;
  shieldUp?: boolean;
  focusAbove?: number;
  breathBelow?: Share;
  /** The foe being attacked has this status. */
  foeHas?: StatusId;
  foeBroken?: boolean;
  /** Steps of the chain so far. */
  chainAtLeast?: number;
  /** Fatigue of the element the effect works on. */
  tiredAbove?: Share;
  tiredBelow?: Share;
  /** Turns whose number can be divided by this. */
  everyTurn?: number;
  /** Seconds since the last hit on the player. */
  unhurtFor?: number;
  /** The element is in the row directly after this one. */
  after?: ElementId;
  place?: 'first' | 'last' | 'middle';
  /** The row holds this element at all. */
  with?: ElementId;
}

/** Which abilities something is about. Everything given must fit. */
export interface AbilityFilter {
  element?: ElementId;
  ability?: AbilityId;
  tag?: AbilityTag;
  sign?: Sign;
  type?: DamageType;
}

export interface StatEffect {
  kind: 'stat';
  stat: StatId;
  /**
   * `add` comes first, then all `increase` on one stat are summed and applied once.
   * There is no multiplying: that is how one build came to beat everything before.
   */
  op: 'add' | 'increase';
  value: number;
  /** Counts only for these abilities. Left out: always. */
  for?: AbilityFilter;
  when?: When;
}

/** Turns a share of one stat into another. All read the sheet before any converting, so order never matters. */
export interface ConvertEffect {
  kind: 'convert';
  from: StatId;
  to: StatId;
  share: Share;
  /** How much of `to` one of `from` gives. */
  rate: number;
}

export type TriggerMoment =
  | { on: 'used'; filter?: AbilityFilter }
  | { on: 'hit'; filter?: AbilityFilter }
  | { on: 'crit' }
  | { on: 'evaded' }
  | { on: 'guarded' }
  | { on: 'interrupted' }
  | { on: 'hurt'; type?: DamageType }
  | { on: 'shieldBroken' }
  | { on: 'shieldFull' }
  | { on: 'statusStarted'; status?: StatusId }
  | { on: 'reaction' }
  | { on: 'foeBroken' }
  | { on: 'chainFull' }
  | { on: 'figure'; figure?: FigureId }
  | { on: 'hpBelow'; share: Share }
  | { on: 'fightStart' }
  | { on: 'everyTicks'; ticks: Ticks };

export interface TriggerEffect {
  kind: 'trigger';
  moment: TriggerMoment;
  /** Only every n-th time. The game counts; there is no chance. */
  every?: number;
  /** At least this long between two times. Left out: `TRIGGER_WAIT`. Steps of a trigger never set off triggers. */
  wait?: Ticks;
  /** Left out: as often as it likes. */
  timesPerFight?: number;
  when?: When;
  steps: readonly PlayerStep[];
}

export const TRIGGER_WAIT: Ticks = 5;

/** Changes how abilities work. Links use the same shape for the one ability that receives them. */
export interface AbilityEffect {
  kind: 'ability';
  for: AbilityFilter;
  /** Percentages add up, like those of a stat. */
  cost?: number;
  cooldown?: number;
  strength?: number;
  fatigue?: number;
  extraCharges?: number;
  /** All its damage becomes this type. */
  becomes?: DamageType;
  /** Happens after its own steps. */
  also?: readonly PlayerStep[];
  /** It pays with life when Breath runs out. */
  paysWithHp?: true;
  when?: When;
}

/** Rules nothing else can express. Each has one implementation in the engine. */
export interface RuleParams {
  /** Life is 1 and never more; everything that gave life gives shield. */
  onlyShield: { share: Share };
  /** No shield at all; what gave shield gives life regeneration. */
  noShield: { share: Share };
  /** Evading is no longer automatic, but a dodge lasts longer. */
  allByHand: { extraTicks: Ticks };
  /** Armor also works, at a share, against these types. */
  armorAgainst: { type: DamageType; share: Share };
  /** The crit meter does not empty all the way. */
  critKeeps: { share: Share };
  /** The chain also runs backwards. */
  chainBackwards: Record<never, never>;
  /** An element may be skipped without breaking the chain. */
  chainSkips: { times: number };
  /** What an element passes on also reaches the one after the next. */
  linkReaches: { element: ElementId; share: Share };
  /** Two statuses that react both stay for a while. */
  reactionKeeps: { share: Share };
  /** Statuses may stack higher. */
  statusStacks: { status: StatusId; extra: number };
  /** A layer cannot be ignored by any attack. */
  layerHolds: { layer: DefenceLayer };
  /** Once per fight life does not go below 1. */
  lastStand: { ticks: Ticks };
  /** The burst needs fewer or more full chains. */
  burstCharge: { chains: number };
  /** Breath and Focus share one pool. */
  onePool: Record<never, never>;
  /** These moves count as another sign, or as any. `rest` is the move without an ability. */
  countsAs: { moves: 'rest' | 'dodge' | ElementId; as: Sign | 'any' };
  /** What the move without an ability gives back, against what it usually does. */
  restGives: { factor: number };
  /** Only the first figure counts, and it never goes dark. The move that finishes it is this much stronger. */
  oneFigure: { stronger: Share };
  /** Forks look at the move before the last one. */
  pokerFace: Record<never, never>;
  /** This status never wears off by itself, but every turn it also costs the player a share of what it does. */
  statusStays: { status: StatusId; hurtsPlayer: Share };
  /** Hits evaded leave part of their strength in the next hit of the player. */
  borrowForce: { share: Share; max: number };
}
export type RuleId = keyof RuleParams;
export type RuleEffect = { [R in RuleId]: { kind: 'rule'; rule: R; params: RuleParams[R] } }[RuleId];

export type Effect = StatEffect | ConvertEffect | TriggerEffect | AbilityEffect | RuleEffect;
