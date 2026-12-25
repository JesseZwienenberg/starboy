/**
 * The 24 items. Eight come from the ordinary challenges, four from the bosses and
 * twelve from their hardenings; `src/game` hands them out. `docs/POORT.md` was
 * measured with these numbers: change one and the gate has to run again.
 */
import type { Effect, ItemDef, RuleId, RuleParams, Stat, StatEffect } from '../contracts/index.ts';

type Extra = Pick<StatEffect, 'part' | 'force' | 'when'>;
const more = (stat: Stat, value: number, extra: Extra = {}): StatEffect => ({ kind: 'stat', stat, op: 'percent', value, ...extra });
const plus = (stat: Stat, value: number, extra: Extra = {}): StatEffect => ({ kind: 'stat', stat, op: 'flat', value, ...extra });
const rule = <R extends RuleId>(name: R, params: RuleParams[R]): Effect => ({ kind: 'rule', rule: name, params }) as Effect;

/** What an item does grows evenly: at level 5 it is worth twice as much as at level 1. */
const GROWTH = [1, 1.25, 1.5, 1.75, 2] as const;
const grow = (effects: (by: number) => Effect[]): ItemDef['levels'] =>
  GROWTH.map((by) => effects(by).map(rounded)) as unknown as ItemDef['levels'];
const rounded = (effect: Effect): Effect =>
  effect.kind === 'stat' ? { ...effect, value: Math.round(effect.value * 10000) / 10000 } : effect;

type Choice = readonly [Effect[], Effect[]];
const item = (
  id: string, slot: ItemDef['slot'], levels: ItemDef['levels'], at3: Choice, at5: Choice, extra: Pick<ItemDef, 'onlyFor' | 'fromBoss'> = {},
): ItemDef => ({ id, slot, ...extra, levels, choices: { 3: at3, 5: at5 } });

export const items: readonly ItemDef[] = [
  // From the ordinary challenges, in their order.
  item('wet-towel', 'part', grow((by) => [more('fatigueGain', -0.5 * by, { when: { fatigueAbove: 0.4 } })]),
    [[more('output', 0.12, { when: { fatigueAbove: 0.5 } })], [more('recovery', 0.35)]],
    [[more('output', 0.25, { when: { fatigueAbove: 0.7 } })], [more('fatigueGain', -0.25, { when: { fatigueBelow: 0.5 } })]]),
  item('bike-bag', 'self', grow((by) => [more('stockCap', 0.14 * by)]),
    [[more('startStock', 0.6)], [more('output', 0.05, { when: { phase: 'first' } }), more('stockCap', 0.12)]],
    [[rule('pantry', { share: 0.4 })], [rule('rebound', { share: 0.3, as: 'strength' })]]),
  item('last-banana', 'part', grow((by) => [more('output', 0.4 * by, { when: { phase: 'last' } })]),
    [[more('fatigueGain', -0.4, { when: { phase: 'last' } })], [more('output', 0.15, { when: { phase: 'first' } })]],
    [[more('output', 0.3, { when: { reserveBelow: 0.3 } })], [more('linkStrength', 0.5, { when: { phase: 'last' } })]]),
  item('grandmas-scarf', 'self', grow((by) => [plus('restGain', 0.2 * by)]),
    [[more('restGain', 0.15)], [more('recovery', 0.2)]],
    [[more('reserveMax', 0.08)], [more('fatigueGain', -0.2, { when: { reserveBelow: 0.4 } })]]),
  item('loose-lace', 'part', grow((by) => [more('output', 0.35 * by, { when: { freshFor: 3 } }), more('output', -0.05)]),
    [[more('recovery', 0.5)], [more('fatigueGain', -0.4, { when: { freshFor: 3 } })]],
    [[more('linkStrength', 0.6, { when: { freshFor: 3 } })], [more('output', 0.18, { when: { phase: 'short' } })]]),
  item('borrowed-pen', 'part', grow((by) => [more('output', 0.18 * by, { force: 'focus' })]),
    [[more('fatigueGain', -0.25, { when: { phaseWants: 'focus' } })], [more('output', 0.12, { force: 'tempo' })]],
    [[more('output', 0.2, { when: { stockAbove: { force: 'focus', share: 0.7 } } })], [more('output', 0.25, { when: { phase: 'first' } })]]),
  item('spare-key', 'self', grow((by) => [more('reserveMax', 0.06 * by)]),
    [[rule('offTheFence', { every: 6 })], [more('shortageCost', -0.12, { when: { reserveBelow: 0.4 } })]],
    [[rule('secondWind', { below: 0.25, breath: 10 })], [more('output', 0.12, { when: { reserveBelow: 0.25 } })]]),
  item('creased-ticket', 'self', grow((by) => [more('demand', -0.1 * by, { when: { phase: 'last' } })]),
    [[more('fatigueGain', -0.25, { when: { phase: 'last' } })], [more('demand', -0.08, { when: { phase: 'first' } })]],
    [[more('output', 0.12, { when: { phase: 'last' } })], [more('shortageCost', -0.3, { when: { phase: 'last' } })]]),

  // From the bosses.
  item('old-racket', 'part', grow((by) => [more('output', 0.36 * by, { when: { everyNth: 3 } })]),
    [[more('fatigueGain', -0.6, { when: { everyNth: 3 } })], [more('linkStrength', 0.7, { when: { everyNth: 3 } })]],
    [[more('output', 0.15, { when: { position: 'first' } })], [more('output', 0.5, { when: { everyNth: 7 } })]],
    { fromBoss: 'tennis-player' }),
  item('loose-brick', 'part', grow((by) => [more('fatigueGain', -0.28 * by, { when: { position: 'last' } })]),
    [[more('output', 0.12, { when: { position: 'last' } })], [more('fatigueGain', -0.2, { when: { phase: 'long' } })]],
    [[more('output', 0.2, { when: { reserveBelow: 0.5 } })], [more('recovery', 0.8, { when: { position: 'last' } })]],
    { fromBoss: 'the-wall' }),
  item('blank-sheet', 'self', grow((by) => [more('output', 0.05 * by), more('startStock', -0.6)]),
    [[more('output', 0.12, { force: 'focus' })], [more('linkStrength', 0.12)]],
    [[more('output', 0.15, { when: { phase: 'first' } })], [more('fatigueGain', -0.12)]],
    { fromBoss: 'empty-page' }),
  item('eighth-tooth', 'part', grow((by) => [more('output', 0.13 * by, { when: { phase: 'short' } })]),
    [[more('fatigueGain', -0.2, { when: { phase: 'short' } })], [more('output', 0.2, { when: { phaseWants: 'strength' } })]],
    [[more('recovery', 0.8)], [more('linkStrength', 0.4, { when: { phase: 'short' } })]],
    { fromBoss: 'eight-headed' }),

  // From the hardenings, in the order of the bosses.
  item('fifth-ball', 'self', grow((by) => [more('output', 0.1 * by, { when: { reserveBelow: 0.35 } })]),
    [[more('fatigueGain', -0.25, { when: { reserveBelow: 0.35 } })], [more('shortageCost', -0.2, { when: { reserveBelow: 0.35 } })]],
    [[rule('callus', { perPhase: 1 })], [more('output', 0.06, { when: { reserveAbove: 0.8 } })]]),
  item('left-glove', 'part', grow((by) => [more('linkStrength', 0.4 * by, { when: { position: 'first' } })]),
    [[more('output', 0.12, { when: { position: 'first' } })], [more('output', 0.18, { when: { position: 'last' } })]],
    [[more('fatigueGain', -0.35, { when: { position: 'first' } })], [more('linkStrength', 0.5)]]),
  item('silent-whistle', 'self', grow((by) => [more('linkStrength', 0.14 * by)]),
    [[more('fatigueGain', -0.08)], [more('linkStrength', 0.3, { when: { phase: 'first' } })]],
    [[more('linkStrength', 0.35, { when: { reserveBelow: 0.4 } })], [more('recovery', 0.35)]]),
  item('wind-jacket', 'self', grow((by) => [more('demand', -0.045 * by, { force: 'tempo' })]),
    [[more('stockCap', 0.25, { force: 'tempo' })], [more('shortageCost', -0.25, { force: 'tempo' })]],
    [[more('output', 0.08, { when: { phaseWants: 'tempo' } })], [rule('standIn', { short: 'tempo', from: 'focus' })]]),
  item('half-cup', 'part', grow((by) => [more('output', 0.13 * by, { when: { stockAbove: { force: 'breath', share: 0.5 } } })]),
    [[more('fatigueGain', -0.25, { when: { stockAbove: { force: 'breath', share: 0.5 } } })], [more('output', 0.25, { force: 'breath' })]],
    [[more('linkStrength', 0.5, { when: { stockAbove: { force: 'breath', share: 0.5 } } })], [more('output', 0.2, { when: { phaseWants: 'breath' } })]]),
  item('last-ice-cube', 'part', grow((by) => [more('recovery', 0.9 * by), more('fatigueGain', -0.06 * by)]),
    [[more('fatigueGain', -0.15)], [more('output', 0.2, { when: { freshFor: 2 } })]],
    [[more('output', 0.18, { when: { fatigueBelow: 0.3 } })], [more('recovery', 1, { when: { fatigueAbove: 0.6 } })]]),
  item('kitchen-timer', 'part', grow((by) => [more('output', 0.13 * by, { when: { phase: 'long' } })]),
    [[more('fatigueGain', -0.25, { when: { phase: 'long' } })], [more('output', 0.5, { when: { everyNth: 5 } })]],
    [[more('linkStrength', 0.4, { when: { phase: 'long' } })], [more('output', 0.15, { when: { phase: 'short' } })]]),
  item('earplugs', 'self', grow((by) => [more('shortageCost', -0.08 * by)]),
    [[more('shortageCost', -0.3, { force: 'focus' })], [more('demand', -0.05, { force: 'focus' })]],
    [[rule('offTheFence', { every: 5 })], [more('shortageCost', -0.25, { when: { reserveAbove: 0.6 } })]]),
  item('folding-table', 'self', grow((by) => [rule('pantry', { share: 0.3 * by }), more('startStock', 0.45 * by)]),
    [[more('stockCap', 0.12)], [more('output', 0.08, { when: { phase: 'first' } })]],
    [[more('restGain', 0.3)], [rule('rebound', { share: 0.35, as: 'breath' })]]),
  item('good-shoes', 'part', grow((by) => [more('output', 0.14 * by, { when: { reserveAbove: 0.7 } })]),
    [[more('fatigueGain', -0.25, { when: { reserveAbove: 0.7 } })], [more('linkStrength', 0.4, { when: { reserveAbove: 0.7 } })]],
    [[more('output', 0.15, { when: { reserveBelow: 0.3 } })], [more('output', 0.12, { when: { fatigueBelow: 0.4 } })]]),
  item('cold-side', 'part', grow((by) => [more('output', 0.2 * by)]),
    [[more('linkStrength', 0.5)], [more('output', 0.3, { force: 'focus' })]],
    [[more('output', 0.4, { when: { reserveBelow: 0.5 } })], [more('output', 0.35, { when: { position: 'last' } })]],
    { onlyFor: 'sleeper' }),
  item('cardboard-fan', 'part', grow((by) => [more('fatigueGain', -0.4 * by, { when: { after: 'smith' } })]),
    [[more('output', 0.12, { when: { after: 'smith' } })], [more('fatigueGain', -0.15)]],
    [[more('output', 0.15, { when: { phaseWants: 'strength' } })], [more('linkStrength', 0.6, { when: { after: 'smith' } })]]),
];
