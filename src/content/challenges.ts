/**
 * The ordinary challenges: each teaches one idea. Only data, made of the same
 * building blocks as the bosses. `tools/balance/tune.ts` sets `scale`.
 */
import type { ChallengeDef, PartRow, Phase } from '../contracts/index.ts';

const phases = (ticks: number, ...demands: Phase['demand'][]): Phase[] => demands.map((demand) => ({ ticks, demand }));

/** The very first minute: two parts, no stars. Lost by a hair, and won when they change places. */
export const opening: { challenge: ChallengeDef; row: PartRow } = {
  challenge: {
    id: 'round-the-block', kind: 'ordinary', scale: 1.9, partCount: 2, traits: [],
    phases: phases(5, [0, 3, 0, 0], [2, 2, 0, 0], [0, 3, 0, 0], [2, 3, 0, 0]),
  },
  row: ['smith', 'vibora', 'diesel', 'sleeper'],
};

/** In the order in which they teach. */
export const ordinary: readonly ChallengeDef[] = [
  {
    // The order of the row matters: with three parts there is no room for one in the wrong place.
    id: 'tuesday-training', kind: 'ordinary', scale: 3.43, partCount: 3, traits: [],
    phases: phases(6, [0, 2, 1, 0], [3, 1, 0, 0], [1, 1, 2, 0], [3, 2, 1, 0]),
  },
  {
    // Stock: what does not fit is lost.
    id: 'grocery-ride', kind: 'ordinary', scale: 3.47, traits: [{ trait: 'stockSize', params: { factor: 0.45 } }],
    phases: phases(6, [0, 3, 0.6, 0], [3.4, 0.6, 0, 0], [0, 3, 0.8, 0.4], [3, 1.6, 0, 0.4], [1, 3, 1, 0]),
  },
  {
    // Fatigue: somebody has to rest.
    id: 'broken-lift', kind: 'ordinary', scale: 3.69, traits: [{ trait: 'tiring', params: { factor: 1.5 } }],
    phases: phases(10, [2, 0.6, 1, 0], [2.4, 0.4, 1.4, 0], [1.4, 0.6, 2.4, 0], [2.6, 0.6, 1.6, 0]),
  },
  {
    // Too much is not good either.
    id: 'birthday-circle', kind: 'ordinary', scale: 5.79, traits: [{ trait: 'returnsOverflow', params: { share: 1, max: 8 } }],
    phases: phases(8, [0, 0.4, 1, 1.6], [0, 0.6, 1.6, 1], [0.6, 0.4, 0.6, 2], [0, 1, 1.6, 1.6]),
  },
  {
    // Orders: every phase asks for something else.
    id: 'moving-day', kind: 'ordinary', scale: 3.58, traits: [],
    phases: phases(7, [4, 0.2, 0, 0], [0, 0.4, 0, 3.4], [0, 4, 0.4, 0], [0.4, 0, 3.6, 0], [4, 0.6, 0, 0.2]),
  },
  {
    // Think first: nothing moves until there is enough Focus.
    id: 'flat-pack', kind: 'ordinary', scale: 6.48,
    traits: [{ trait: 'emptyStart', params: {} }, { trait: 'frozenUntil', params: { force: 'focus', amount: 14, output: 0.2 } }],
    phases: phases(7, [0, 0, 0, 0.8], [1, 0.4, 0, 1.4], [2.4, 0.8, 0, 1], [2.6, 1, 0.6, 1.2]),
  },
  {
    // Fatigue comes along to the next phase.
    id: 'early-swim', kind: 'ordinary', scale: 4.48,
    traits: [{ trait: 'fatigueStays', params: {} }, { trait: 'poorRest', params: { factor: 0.8 } }],
    phases: phases(8, [0, 1, 2.4, 0], [0.8, 0.6, 2.6, 0], [0, 2, 2, 0.6], [1, 1, 2.6, 0], [0.6, 2, 2.6, 0.4]),
  },
  {
    // Save something for the end.
    id: 'last-train', kind: 'ordinary', scale: 5.28,
    traits: [{ trait: 'demandScale', params: { factor: 2 }, from: 0.8 }],
    phases: phases(6, [0.6, 1.4, 0.4, 0.4], [0.4, 1.6, 0.8, 0], [1.2, 1.4, 0.2, 0.6], [0.4, 1.6, 0.8, 0.4], [0.8, 2.4, 1, 0.2]),
  },
];
