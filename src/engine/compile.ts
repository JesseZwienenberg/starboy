/**
 * Turns a loadout and a challenge into flat tables, so a tick only adds and
 * multiplies. Everything that is fixed for a whole phase is summed here; what
 * depends on Reserve, fatigue or stock stays in short lists.
 */
import {
  FORCES, type AttemptInput, type ChallengeDef, type EffectSource, type Force, type LinkId,
  type PartDef, type PartId, type RuleId, type RuleParams, type Share, type Stat, type StatEffect,
  type TraitId, type TraitParams, type When,
} from '../contracts/index.ts';
import { parts as partDefs } from './data/parts.ts';
import { TUNING } from './tuning.ts';

const PART_STATS = ['output', 'fatigueGain', 'recovery', 'linkStrength'] as const;
const WHOLE_STATS = ['restGain', 'stockCap', 'startStock', 'reserveMax', 'shortageCost', 'demand'] as const;
export const STAT: Readonly<Record<Stat, number>> = Object.fromEntries(
  [...PART_STATS, ...WHOLE_STATS].map((stat, index) => [stat, index]),
) as Record<Stat, number>;
const STAT_COUNT = PART_STATS.length + WHOLE_STATS.length;
/** Room for four parts with four forces each. */
const SLOTS = 16;

export const forceIndex = (force: Force): number => FORCES.indexOf(force);
const partById = new Map<PartId, PartDef>(partDefs.map((part) => [part.id, part]));

export interface CompiledPart {
  id: PartId;
  output: readonly number[];
  rest: number;
  fatigue: number;
  link: LinkId;
  /** The forces it makes seriously. */
  makes: readonly boolean[];
  /** The force it makes most of. */
  main: number;
  out: boolean;
}

/** A stat effect whose condition can change from tick to tick. */
export interface LiveEffect {
  stat: number;
  /** -1: every force. */
  force: number;
  percent: boolean;
  value: number;
  phases: readonly boolean[];
  /** The part it works on; -1 for the whole motor. */
  part: number;
  when: When;
  stockForce: number;
}

export interface ActiveRule<R extends RuleId> {
  params: RuleParams[R];
  source: EffectSource;
  /** Index in the row of `params.part`, `from` or `strong`; -1 when the rule is not about a part. */
  part: number;
  /** Index in the row of `to` or `idle`. */
  other: number;
}
export type RuleTable = { [R in RuleId]?: ActiveRule<R>[] };

export interface ActiveTrait<T extends TraitId> {
  params: TraitParams[T];
  /** First and one past the last tick it works. */
  from: number;
  until: number;
}
export type TraitTable = { [T in TraitId]?: ActiveTrait<T>[] };

export interface Compiled {
  parts: readonly CompiledPart[];
  phases: ChallengeDef['phases'];
  /** The force each phase asks most of. */
  wants: readonly number[];
  totalTicks: number;
  percent: Float64Array;
  flat: Float64Array;
  /** Per stat; for stats of a part, `stat * 4 + part`. Left out where nothing can change. */
  live: readonly (LiveEffect[] | undefined)[];
  /** Per stat: whether anything is added after the percentages. */
  hasFlat: readonly boolean[];
  rules: RuleTable;
  traits: TraitTable;
}

export const slotOf = (compiled: Compiled, stat: number, phase: number, slot: number): number =>
  (stat * compiled.phases.length + phase) * SLOTS + slot;

export function largest(values: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if ((values[i] as number) > (values[best] as number)) best = i;
  return best;
}

const isLive = (when: When): boolean =>
  when.reserveBelow !== undefined || when.reserveAbove !== undefined || when.fatigueBelow !== undefined ||
  when.fatigueAbove !== undefined || when.stockAbove !== undefined || when.freshFor !== undefined ||
  when.everyNth !== undefined;

/** The names under which rules point at parts. */
interface RulePlaces { part?: PartId; strong?: PartId; idle?: PartId; from?: PartId; to?: PartId }

export function compile({ loadout, challenge }: AttemptInput): Compiled {
  const { phases } = challenge;
  const totalTicks = phases.reduce((sum, phase) => sum + phase.ticks, 0);
  const traits: Partial<Record<TraitId, ActiveTrait<TraitId>[]>> = {};
  for (const { trait, params, from, until } of challenge.traits) {
    (traits[trait] ??= []).push({ params, from: tickAt(from ?? 0, totalTicks), until: tickAt(until ?? 1, totalTicks) });
  }
  const outTraits = (traits as TraitTable).partOut;
  const row = loadout.parts.slice(0, challenge.partCount ?? loadout.parts.length);
  const parts = row.map((id): CompiledPart => {
    const def = partById.get(id);
    if (!def) throw new Error(`Unknown part ${id}`);
    return {
      id, output: def.output, rest: def.rest, fatigue: def.fatigue, link: def.link,
      makes: def.output.map((amount) => amount >= TUNING.makes),
      main: largest(def.output),
      out: outTraits?.some((trait) => trait.params.part === id) ?? false,
    };
  });
  const wants = phases.map((phase) => largest(phase.demand));
  const size = STAT_COUNT * phases.length * SLOTS;
  const compiled: Compiled = {
    parts, phases, wants, totalTicks, traits: traits as TraitTable,
    percent: new Float64Array(size), flat: new Float64Array(size),
    live: new Array<LiveEffect[] | undefined>(STAT_COUNT * 4).fill(undefined),
    hasFlat: new Array<boolean>(STAT_COUNT).fill(false), rules: {},
  };
  const rules: Partial<Record<RuleId, ActiveRule<RuleId>[]>> = compiled.rules as never;

  for (const { effect, strength, source } of loadout.effects) {
    if (effect.kind === 'stat') {
      addStat(compiled, effect, effect.value * strength);
      continue;
    }
    const params = effect.params as RulePlaces;
    const about = params.part ?? params.strong ?? (effect.rule === 'duoOverflow' ? params.from : undefined);
    const other = params.idle ?? (effect.rule === 'duoOverflow' ? params.to : undefined);
    const part = about === undefined ? -1 : row.indexOf(about);
    const otherPart = other === undefined ? -1 : row.indexOf(other);
    // A rule about a part that is not in the row has nothing to work on.
    if ((about !== undefined && part < 0) || (other !== undefined && otherPart < 0)) continue;
    (rules[effect.rule] ??= []).push({ params: effect.params, source, part, other: otherPart });
  }
  return compiled;
}

const tickAt = (share: Share, total: number): number => Math.ceil(share * total - 1e-9);

function addStat(compiled: Compiled, effect: StatEffect, value: number): void {
  const stat = STAT[effect.stat];
  const when = effect.when ?? {};
  const force = effect.force === undefined ? -1 : forceIndex(effect.force);
  const { parts } = compiled;
  const live = isLive(when);
  if (stat < PART_STATS.length) {
    for (let p = 0; p < parts.length; p++) {
      if (effect.part !== undefined && parts[p]?.id !== effect.part) continue;
      if (!fitsRow(compiled, when, p)) continue;
      place(compiled, effect, stat, force, value, p, p * 4, stat === 0, live);
    }
    return;
  }
  const about = effect.part === undefined ? -1 : parts.findIndex((part) => part.id === effect.part);
  if (effect.part !== undefined && about < 0) return;
  if ((when.position || when.after) && (about < 0 || !fitsRow(compiled, when, about))) return;
  const perForce = effect.stat !== 'restGain' && effect.stat !== 'reserveMax';
  place(compiled, effect, stat, force, value, about, 0, perForce, live);
}

function fitsRow({ parts }: Compiled, when: When, p: number): boolean {
  if (when.position === 'first' && p !== 0) return false;
  if (when.position === 'last' && p !== parts.length - 1) return false;
  return when.after === undefined || (p > 0 && parts[p - 1]?.id === when.after);
}

function place(
  compiled: Compiled, effect: StatEffect, stat: number, force: number, value: number,
  part: number, firstSlot: number, perForce: boolean, live: boolean,
): void {
  const when = effect.when ?? {};
  const always = when.phase === undefined && when.phaseWants === undefined;
  const fits = compiled.phases.map((phase, index) => always || fitsPhase(compiled, when, index, phase.ticks));
  const percent = effect.op === 'percent';
  if (!percent) (compiled.hasFlat as boolean[])[stat] = true;
  if (live) {
    const entry: LiveEffect = {
      stat, force: perForce ? force : -1, percent, value, phases: fits, part, when,
      stockForce: when.stockAbove ? forceIndex(when.stockAbove.force) : -1,
    };
    const live = compiled.live as (LiveEffect[] | undefined)[];
    (live[stat * 4 + (stat < PART_STATS.length ? part : 0)] ??= []).push(entry);
    return;
  }
  const table = percent ? compiled.percent : compiled.flat;
  for (let phase = 0; phase < fits.length; phase++) {
    if (!fits[phase]) continue;
    const base = slotOf(compiled, stat, phase, firstSlot);
    for (let slot = 0; slot < (perForce ? 4 : 1); slot++) {
      if (!perForce || force < 0 || force === slot) table[base + slot] = (table[base + slot] as number) + value;
    }
  }
}

function fitsPhase({ phases, wants }: Compiled, when: When, index: number, ticks: number): boolean {
  if (when.phase === 'first' && index !== 0) return false;
  if (when.phase === 'last' && index !== phases.length - 1) return false;
  if (when.phase === 'long' && ticks < TUNING.longPhase) return false;
  if (when.phase === 'short' && ticks > TUNING.shortPhase) return false;
  return when.phaseWants === undefined || wants[index] === forceIndex(when.phaseWants);
}
