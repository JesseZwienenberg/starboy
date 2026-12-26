/**
 * Finds the `scale` of every ordinary challenge at which a blind player needs the
 * aimed number of tries. Prints them; copy them to `src/content/challenges.ts`.
 */
import type { BossDef } from '../../src/contracts/index.ts';
import { ordinary } from '../../src/content/challenges.ts';
import { perform } from '../gate/tasks.ts';


/** Points a player roughly has for each, and how many blind tries it should take. */
const ORDINARY_AIM: Readonly<Record<string, { points: number; tries: number }>> = {
  'tuesday-training': { points: 30, tries: 5 },
  'grocery-ride': { points: 31, tries: 7 },
  'broken-lift': { points: 33, tries: 9 },
  'birthday-circle': { points: 36, tries: 11 },
  'moving-day': { points: 40, tries: 13 },
  'flat-pack': { points: 44, tries: 15 },
  'early-swim': { points: 48, tries: 18 },
  // The hard part is only at the end, so a long row of tries there all look the same.
  'last-train': { points: 52, tries: 14 },
};

const median = (list: number[]): number => list.sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
for (const challenge of ordinary) {
  const { points, tries } = ORDINARY_AIM[challenge.id]!;
  const need = (scale: number): number => median(perform({
    do: 'blind', boss: { ...challenge, scale } as unknown as BossDef, points, count: 120, limit: 300, seed: 7,
  }) as number[]);
  let low = 1;
  let high = 12;
  for (let step = 0; step < 9; step++) {
    const middle = (low + high) / 2;
    if (need(middle) < tries) low = middle; else high = middle;
  }
  const scale = Math.round(high * 100) / 100;
  console.log(challenge.id.padEnd(18), 'scale', scale, 'tries', need(scale), 'now', challenge.scale, need(challenge.scale));
}
