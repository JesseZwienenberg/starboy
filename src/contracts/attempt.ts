import type { EffectSource, Loadout } from './build.ts';
import type { ChallengeDef, TraitId } from './challenge.ts';
import type { RuleId } from './effects.ts';
import type { LinkId } from './parts.ts';
import type { ForceVec, PartId, Share } from './vocabulary.ts';

/** Same input, same result, on every device. Hardenings are already part of `challenge.traits`. */
export interface AttemptInput {
  loadout: Loadout;
  challenge: ChallengeDef;
}

export type PartState =
  | 'working'
  /** Nothing useful to make: the stock is full enough. */
  | 'idle'
  /** Too tired to go on. */
  | 'exhausted'
  /** An order let it rest. */
  | 'ordered'
  /** The challenge keeps it home. */
  | 'out';

export interface PartTick {
  part: PartId;
  state: PartState;
  made: ForceVec;
  rest: number;
  /** After this tick. */
  fatigue: Share;
  /** What it got from the part before it, if anything. */
  received?: LinkId;
}

/** Things worth showing. Everything that is not an ordinary tick of work. */
export type AttemptEvent =
  | { type: 'ruleFired'; rule: RuleId; source: EffectSource; part?: PartId }
  | { type: 'traitFired'; trait: TraitId }
  | { type: 'traitEnded'; trait: TraitId }
  /** Index into `Loadout.orders`. Only on the tick where another order takes over. */
  | { type: 'orderStarted'; order: number }
  /** A shortage that did not cost Reserve. */
  | { type: 'shortageForgiven'; source: EffectSource };

export interface TickLog {
  tick: number;
  phase: number;
  /** What was really asked, after every rule. */
  demand: ForceVec;
  /** In the order they worked. */
  parts: readonly PartTick[];
  /** After this tick. */
  stock: ForceVec;
  shortage: ForceVec;
  /** Made but lost because the stock was full. */
  overflow: ForceVec;
  /** Share of the starting Reserve, after this tick. */
  reserve: Share;
  events: readonly AttemptEvent[];
}

export interface AttemptResult {
  won: boolean;
  /** Share of all ticks completed; 1 when won. */
  reached: Share;
  /** 0 when lost. */
  reserveLeft: Share;
  /** The phase where it stopped, or the last one. */
  lastPhase: number;
}

export interface AttemptLog {
  result: AttemptResult;
  /** What the stock can hold, to draw how full it is. */
  stockCap: ForceVec;
  ticks: readonly TickLog[];
}
