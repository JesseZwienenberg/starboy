/** Short ways to write data. */
import type { DamageType, PlayerStep, StatEffect, StatId } from '../../contracts/fight/index.ts';

export const buff = (id: string, stat: StatId, value: number, ticks: number, op: StatEffect['op'] = 'increase'): PlayerStep =>
  ({ do: 'buff', id, ticks, effects: [{ kind: 'stat', stat, op, value } satisfies StatEffect] });
export const hit = (type: DamageType, power: number, abilityPower = 0, more: Partial<Extract<PlayerStep, { do: 'damage' }>> = {}): PlayerStep =>
  ({ do: 'damage', type, amount: { power, abilityPower }, ...more });
