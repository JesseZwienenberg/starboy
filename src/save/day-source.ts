import type { DayFacts, ManualDaySource, SaveState } from '../contracts/index.ts';

/**
 * The days the player tapped in, read from the save. A server can take this place
 * later: see docs/KOPPELING.md.
 */
export function createManualDaySource(
  state: () => SaveState,
  record: (facts: DayFacts) => Promise<void>,
): ManualDaySource {
  return {
    record,
    async read(from, to) {
      return Object.entries(state().days)
        .filter(([day]) => day >= from && day <= to)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([day, { activities }]) => ({ day, activities }));
    },
  };
}
