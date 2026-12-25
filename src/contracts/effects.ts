/**
 * Everything that changes how the motor runs, as data. Small stars, big stars,
 * duo stars and items all speak this language.
 *
 * The Motor thread owns this file: it may add, change or drop building blocks
 * whenever the gate asks for it, as long as the data that uses them follows in
 * the same pull request.
 */
import type { Force, PartId, Share } from './vocabulary.ts';

export type Stat =
  /** What a part makes per tick. */
  | 'output'
  /** How much fatigue working adds. Lower is better. */
  | 'fatigueGain'
  /** How fast a resting part recovers. */
  | 'recovery'
  /** How much Rest comes in. */
  | 'restGain'
  /** How strong the thing is that a part passes on. */
  | 'linkStrength'
  /** How much of a force the stock holds. */
  | 'stockCap'
  /** Stock at the start of an attempt. */
  | 'startStock'
  /** Reserve at the start of an attempt. */
  | 'reserveMax'
  /** Reserve lost per unit of shortage. Lower is better. */
  | 'shortageCost'
  /** What a phase asks. Lower is better. */
  | 'demand';

/** All given conditions must hold. Left out means always. */
export interface When {
  position?: 'first' | 'last';
  phase?: 'first' | 'last' | 'long' | 'short';
  /** The force this phase asks most of. */
  phaseWants?: Force;
  reserveBelow?: Share;
  reserveAbove?: Share;
  /** Fatigue of the part the effect works on. */
  fatigueBelow?: Share;
  fatigueAbove?: Share;
  /** Stock of `force` is filled for at least `share`. */
  stockAbove?: { force: Force; share: Share };
  /** The part directly before this one in the row. */
  after?: PartId;
  /** Only the first `ticks` ticks of work after a rest. */
  freshFor?: number;
  /** Only every n-th tick in a row that the part works. */
  everyNth?: number;
}

export interface StatEffect {
  kind: 'stat';
  stat: Stat;
  /**
   * `percent`: 0.1 is ten percent more. All percentages on one stat are summed
   * before they are applied, so the order of stars never matters.
   * `flat`: added after the percentages.
   */
  op: 'percent' | 'flat';
  value: number;
  /** Left out: all parts. Ignored for stats that do not belong to a part. */
  part?: PartId;
  /** Left out: all forces. Only for `output`, `stockCap`, `startStock`, `shortageCost` and `demand`. */
  force?: Force;
  when?: When;
}

/**
 * Rules that no `StatEffect` can express: the name and its knobs. The motor has
 * one implementation per name. Prices that are plain numbers go in a `StatEffect`
 * next to the rule.
 */
export interface RuleParams {
  /** Gifstaart: every n-th strike hits `factor` times, for some Focus. */
  venomTail: { every: number; factor: number; focusCost: number };
  /** Van het hek: every n-th shortage does not count. */
  offTheFence: { every: number };
  /** Diesel: each phase without rest makes the Diesel faster; resting resets it. */
  noRestStreak: { gainPerPhase: number; maxPhases: number };
  /** Tweede adem: once, when Reserve drops below a share. */
  secondWind: { below: Share; breath: number };
  /** Onder water: the first ticks of a phase ask everything as Breath. */
  underWater: { ticks: number };
  /** Keerpunt: Rest that comes in is multiplied, then the stock is empty. */
  turningPoint: { factor: number };
  /** Stroomlijn: a shortage of one force is taken from the stock of another. */
  standIn: { short: Force; from: Force };
  /** Aambeeld: a force is kept until the last phase and then strikes at once. */
  anvil: { force: Force; keep: Share };
  /** Gloeiend ijzer: output grows every tick of work while another stock drains. */
  glowingIron: { part: PartId; gainPerTick: number; maxTicks: number; drains: Force; drainPerTick: number };
  /** Eelt: the first shortages of each phase do not count. */
  callus: { perPhase: number };
  /** Winterslaap: no short rests, but one full recovery. */
  hibernation: { reserveBack: Share };
  /** Droomlading: a part that does nothing for some turns gives Rest. */
  dreamCharge: { part: PartId; idleTurns: number; rest: number };
  /** Voorraadkast: overflow is kept for the next phase. */
  pantry: { share: Share };
  /** Restjesdag: any force can be turned into another, at a loss. */
  leftovers: { loss: Share };
  /** Stevig ontbijt: the first phases ask nothing. */
  bigBreakfast: { phases: number };
  /** Duo star: what one part makes too much goes to the other part's force. */
  duoOverflow: { from: PartId; to: PartId; share: Share };
  /** Duo star: a part is stronger while another has nothing to do. */
  duoWhileIdle: { strong: PartId; idle: PartId; gain: Share };
}
export type RuleId = keyof RuleParams;

export type RuleEffect = {
  [R in RuleId]: { kind: 'rule'; rule: R; params: RuleParams[R] };
}[RuleId];

export type Effect = StatEffect | RuleEffect;
