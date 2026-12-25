import type { Effect, RuleId, RuleParams, Stat, StatEffect } from '../../contracts/index.ts';

type Extra = Pick<StatEffect, 'part' | 'force' | 'when'>;

/** `value` 0.1 is ten percent more. */
export const more = (stat: Stat, value: number, extra: Extra = {}): StatEffect =>
  ({ kind: 'stat', stat, op: 'percent', value, ...extra });

export const plus = (stat: Stat, value: number, extra: Extra = {}): StatEffect =>
  ({ kind: 'stat', stat, op: 'flat', value, ...extra });

export const rule = <R extends RuleId>(name: R, params: RuleParams[R]): Effect =>
  ({ kind: 'rule', rule: name, params }) as Effect;
