import type { ElementId, PlainStat } from '../../src/contracts/fight/index.ts';
import { abilities, points } from './data.ts';
import type { Fighter } from './sim.ts';

export const ELEMENTS: readonly ElementId[] = ['vibora', 'diesel', 'swimmer', 'smith', 'sleeper', 'cook'];

/** A small repeatable source of numbers. Only for making builds: a fight itself knows no chance. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A build with its points as a list, so one can be exchanged. */
export interface Plan { row: ElementId[]; picks: Record<ElementId, [string, string]>; spent: number[] }

export function randomPlan(rng: () => number, count: number): Plan {
  const pool = [...ELEMENTS];
  const row = Array.from({ length: 4 }, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]!);
  const picks = Object.fromEntries(ELEMENTS.map((element) => {
    const own = abilities.filter((one) => one.element === element).map((one) => one.id);
    own.splice(Math.floor(rng() * own.length), 1);
    return [element, own as [string, string]];
  })) as Plan['picks'];
  // Nobody spreads evenly: every build leans on some kinds more than on others.
  const lean = points.map(() => rng() ** 2);
  const sum = lean.reduce((a, b) => a + b, 0);
  const spent = Array.from({ length: count }, () => {
    let left = rng() * sum;
    for (let i = 0; i < lean.length; i++) if ((left -= lean[i]!) <= 0) return i;
    return 0;
  });
  return { row, picks, spent };
}

export function toFighter(plan: Plan): Fighter {
  const stats: Partial<Record<PlainStat | 'resistAll', number>> = {};
  for (const i of plan.spent) for (const [key, value] of Object.entries(points[i]!.gives)) stats[key as PlainStat] = (stats[key as PlainStat] ?? 0) + value;
  return { row: plan.row, picks: plan.row.map((element) => plan.picks[element]), stats };
}
export const randomFighter = (rng: () => number, count: number): Fighter => toFighter(randomPlan(rng, count));
