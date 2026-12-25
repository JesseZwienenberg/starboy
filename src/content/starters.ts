/**
 * Three builds to begin with, for exactly the first thirty points. Each comes past a
 * quarter of the first boss and loses, with room to do better by changing something.
 * No single change is enough to win: `content.test.ts` tries them.
 */
import type { Orders, PartRow, StarId, StarterBuild } from '../contracts/index.ts';

const starter = (id: string, parts: PartRow, orders: Orders, stars: readonly StarId[]): StarterBuild => ({
  id, build: { stars: Object.fromEntries(stars.map((star) => [star, 'plain' as const])), parts, orders, partItems: {} },
});

export const starters: readonly StarterBuild[] = [
  starter('first-strike', ['vibora', 'smith', 'diesel', 'swimmer'],
    [
      { when: { if: 'lastPhase' }, then: { do: 'allOut' } },
      { when: { if: 'partTired', part: 'vibora' }, then: { do: 'rest', part: 'vibora' } },
    ],
    [
      'padel-1-0-a', 'padel-1-0-b', 'padel-2-0-a', 'padel-2-0-b', 'drop-shot', 'padel-1-0-c', 'padel-2-1-a', 'padel-2-1-b',
      'short-rallies', 'padel-2-0-f', 'padel-2-1-f', 'padel-2-0-e', 'padel-2-1-e', 'padel-2-1-d', 'padel-2-0-c', 'padel-2-1-c',
      'padel-2-0-d', 'padel-3-0-a', 'padel-3-2-a', 'padel-3-2-b', 'padel-3-2-f', 'padel-3-2-c', 'padel-3-1-b', 'padel-3-1-c',
      'padel-3-1-d', 'padel-4-2-a', 'padel-4-2-b', 'padel-4-2-f', 'padel-4-2-e', 'padel-4-2-d',
    ]),
  starter('long-haul', ['swimmer', 'diesel', 'cook', 'vibora'],
    [
      { when: { if: 'phaseWants', force: 'focus' }, then: { do: 'deliver', force: 'focus' } },
      { when: { if: 'reserveBelow', share: 0.4 }, then: { do: 'allOut' } },
    ],
    [
      'running-1-0-a', 'running-1-0-b', 'running-2-0-f', 'pacemaker', 'swimming-1-0-a', 'swimming-1-0-c', 'swimming-2-1-d',
      'swimming-2-1-e', 'relay', 'swimming-2-0-a', 'swimming-2-0-b', 'swimming-2-0-c', 'swimming-3-0-a', 'swimming-3-0-b',
      'full-lungs', 'running-2-0-c', 'swimming-1-0-b', 'swimming-2-1-a', 'swimming-3-0-c', 'swimming-3-0-e', 'swimming-4-1-d',
      'swimming-3-1-f', 'running-1-0-c', 'running-2-1-f', 'running-2-0-e', 'running-2-0-d', 'running-3-0-f', 'running-3-0-e',
      'running-3-0-a', 'running-3-0-b',
    ]),
  starter('well-rested', ['cook', 'vibora', 'swimmer', 'sleeper'],
    [
      { when: { if: 'partTired' }, then: { do: 'save' } },
      { when: { if: 'lastPhase' }, then: { do: 'allOut' } },
    ],
    [
      'food-1-0-a', 'food-1-0-b', 'food-2-0-f', 'big-breakfast', 'sleep-1-0-a', 'sleep-1-0-c', 'sleep-2-1-c', 'sleep-2-1-d',
      'sleep-2-1-e', 'sleep-3-2-b', 'sleep-3-2-a', 'sleep-3-2-f', 'power-nap', 'food-1-0-c', 'food-2-1-e', 'food-2-1-d',
      'all-prepared', 'sleep-1-0-b', 'sleep-2-1-b', 'sleep-3-2-c', 'food-2-0-a', 'food-2-0-b', 'food-2-1-c', 'food-2-0-e',
      'food-3-1-a', 'food-3-1-b', 'food-3-1-f', 'sleep-3-2-d', 'sleep-3-1-d', 'sleep-3-1-c',
    ]),
];
