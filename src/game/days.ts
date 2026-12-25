/** Counting with calendar days. Always in UTC, so summer time never adds or drops one. */
import type { DayKey } from '../contracts/index.ts';

const DAY = 86_400_000;

export const dayNumber = (day: DayKey): number => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY);
export const dayKey = (number: number): DayKey => new Date(number * DAY).toISOString().slice(0, 10);

export function daysFrom(first: DayKey, last: DayKey): DayKey[] {
  const start = dayNumber(first);
  return Array.from({ length: Math.max(0, dayNumber(last) - start + 1) }, (_, i) => dayKey(start + i));
}
