/** What gets worse between two attempts, as one fact. The sentence is in `src/content`. */
import type { AttemptLog, Setback } from '../contracts/index.ts';
import { FORCES } from '../contracts/index.ts';

/** Shares of all ticks, and amounts per tick, below which a difference says nothing. */
const RESTS = 0.04;
const FATIGUE = 0.08;
const AMOUNT = 0.05;

/** Nothing when no clear difference is found: saying nothing is better than guessing. */
export function whyWorse(before: AttemptLog, after: AttemptLog): Setback | undefined {
  const count = Math.min(before.ticks.length, after.ticks.length);
  if (count === 0) return undefined;
  const most = <T>(list: readonly T[], by: (one: T) => number, least: number): T | undefined => {
    const top = list.reduce<T | undefined>((best, one) => (best === undefined || by(one) > by(best) ? one : best), undefined);
    return top !== undefined && by(top) > least ? top : undefined;
  };
  /** Rest because it has to: a part that is idle has nothing to do. */
  const rested = ({ ticks }: AttemptLog, part: string): number =>
    ticks.slice(0, count).filter((tick) => tick.parts.some((one) => one.part === part && (one.state === 'exhausted' || one.state === 'ordered'))).length / count;
  const total = ({ ticks }: AttemptLog, what: 'shortage' | 'overflow', force: number): number =>
    ticks.slice(0, count).reduce((sum, tick) => sum + tick[what][force]!, 0) / count;
  const indexes = FORCES.map((_, force) => force);

  const both = after.ticks[0]!.parts.map(({ part }) => part).filter((part) => before.ticks[0]!.parts.some((one) => one.part === part));
  const part = most(both, (one) => rested(after, one) - rested(before, one), RESTS);
  if (part) return { worse: 'rests', part };
  const fatigue = ({ ticks }: AttemptLog, one: string): number =>
    ticks.slice(0, count).reduce((sum, tick) => sum + (tick.parts.find(({ part: id }) => id === one)?.fatigue ?? 0), 0) / count;
  const tired = most(both, (one) => fatigue(after, one) - fatigue(before, one), FATIGUE);
  if (tired) return { worse: 'tires', part: tired };
  for (const [what, worse] of [['shortage', 'short'], ['overflow', 'lost']] as const) {
    const force = most(indexes, (one) => total(after, what, one) - total(before, what, one), AMOUNT);
    if (force !== undefined) return { worse, force: FORCES[force]! };
  }
  return undefined;
}
