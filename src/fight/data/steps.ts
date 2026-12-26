/** Short ways to write data. */
import type { DamageType, PlayerStep, StatEffect, StatId, Ticks } from '../../contracts/fight/index.ts';
import { TICKS_PER_TURN } from '../../contracts/fight/index.ts';

/** Everything that lasts is counted in turns. */
export const turns = (count: number): Ticks => count * TICKS_PER_TURN;

export const buff = (id: string, stat: StatId, value: number, ticks: number, op: StatEffect['op'] = 'increase'): PlayerStep =>
  ({ do: 'buff', id, ticks, effects: [{ kind: 'stat', stat, op, value } satisfies StatEffect] });
export const hit = (type: DamageType, power: number, abilityPower = 0, more: Partial<Extract<PlayerStep, { do: 'damage' }>> = {}): PlayerStep =>
  ({ do: 'damage', type, amount: { power, abilityPower }, ...more });
