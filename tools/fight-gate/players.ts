/** Random builds for the new fight. Until there is a sky, points come from the list of the proof. */
import type { ElementId, FightLoadout, StatId, SourcedEffect } from '../../src/contracts/fight/index.ts';
import { DAMAGE_TYPES } from '../../src/contracts/fight/index.ts';
import { abilities } from '../../src/fight/data/abilities.ts';
import { points } from '../fight-proof/data.ts';
import { mulberry, randomPlan, type Plan } from '../fight-proof/players.ts';

export { ELEMENTS } from '../fight-proof/players.ts';
export type { Plan };
export type Layer = (typeof points)[number]['group'];
/** The points of one kind, to see what they are worth. */
export const pointsOf = (layer: Layer): number[] => points.flatMap((point, i) => (point.group === layer ? [i] : []));

/** The same number always gives the same build. */
export const planOf = (index: number, spend: number): Plan => randomPlan(mulberry(index * 2654435761 + 17), spend);

/** The points are from before the turns. What comes back over time is worth another amount since then. */
const IN_TURNS: Readonly<Record<string, number>> = { breathRegen: 0.4, shieldRecharge: 0.5, shieldWait: 5, dodgeRecharge: 2, regen: 0.8 };

export function loadoutOf(plan: Plan): FightLoadout {
  const sum = new Map<StatId, number>();
  const add = (stat: StatId, value: number): void => { sum.set(stat, (sum.get(stat) ?? 0) + value); };
  for (const spent of plan.spent) for (const [stat, given] of Object.entries(points[spent]!.gives)) {
    const value = given * (IN_TURNS[stat] ?? 1);
    if (stat === 'resistAll') { for (const type of DAMAGE_TYPES) if (type !== 'impact') add(`resist:${type}`, value); } else add(stat as StatId, value);
  }
  const get = (id: string) => abilities.find((one) => one.id === id)!;
  return {
    row: plan.row,
    abilities: plan.row.map((element: ElementId) => { const [upper, lower] = plan.picks[element]; return [get(upper), get(lower)] as const; }),
    effects: [...sum].map(([stat, value]): SourcedEffect => ({
      source: { from: 'small', star: stat, kind: stat }, effect: { kind: 'stat', stat, op: 'add', value }, strength: 1,
    })),
  };
}
