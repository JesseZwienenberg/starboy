import { describe, expect, it } from 'vitest';
import { rules } from '../../src/app/rules.ts';
import { canBeWon, engine } from '../../src/engine/index.ts';
import { directWorker, longestDrought, play } from '../../tools/simulate/player.ts';

describe.each([
  { who: 'someone who plays all evening', seed: 1, attemptsPerDay: 40 },
  { who: 'someone who plays a little', seed: 2, attemptsPerDay: 15 },
])('sixty days of $who', ({ seed, attemptsPerDay }) => {
  it('keeps going, and always leaves something to choose', async () => {
    const { days, state } = await play(rules, engine, directWorker(engine, canBeWon), {
      seed, attemptsPerDay, days: 60, firstDay: '2030-01-01',
    });
    expect(days).toHaveLength(60);
    // A day can only add: points never go down.
    for (const [i, day] of days.entries()) if (i > 0) expect(day.points).toBeGreaterThanOrEqual(days[i - 1]!.points);
    expect(days.at(-1)!.share).toBeLessThanOrEqual(0.4);
    // Never three days in a row without anything new; day points and the Star of the Day do not count.
    expect(longestDrought(days)).toBeLessThan(3);
    expect(rules.waitingDays(state, '2030-03-01').length).toBeLessThanOrEqual(2);
  }, 120_000);
});
