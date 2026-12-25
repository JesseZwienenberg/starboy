import type { BossDef, HardeningDef, Phase } from '../../contracts/index.ts';

const phases = (ticks: number, ...demands: Phase['demand'][]): Phase[] => demands.map((demand) => ({ ticks, demand }));
const hardening = (id: string, ...traits: HardeningDef['traits']): HardeningDef => ({ id, traits });

export const bosses: readonly BossDef[] = [
  {
    id: 'tennis-player', kind: 'boss', model: 'tennis-player', theme: 'tennis-player', scale: 4.47,
    phases: phases(8, [0, 1.7, 0, 2.4], [0, 1.7, 0.6, 2.4], [0.8, 1.8, 0, 2.4], [0, 1.7, 0.8, 2.5], [0.8, 2, 0, 2.5], [0.8, 1.7, 0.4, 2.7], [0, 2.2, 0.8, 2.7], [0.6, 2.2, 0, 3]),
    traits: [
      { trait: 'shortageHurts', params: { factor: 1.6 } },
      { trait: 'returnsOverflow', params: { share: 0.9, max: 6 } },
    ],
    hardenings: [
      hardening('fifth-set', { trait: 'demandScale', params: { factor: 1.4 }, from: 0.75 }),
      hardening('left-handed', { trait: 'rowReversed', params: {} }, { trait: 'demandScale', params: { factor: 1.12 } }),
      hardening('no-coaching', { trait: 'ordersLimited', params: { count: 0 } }, { trait: 'demandScale', params: { factor: 1.1 } }),
    ],
  },
  {
    id: 'the-wall', kind: 'boss', model: 'the-wall', theme: 'the-wall', scale: 5.85,
    phases: phases(10, [0, 3, 0.8, 0], [0, 3.2, 1, 0], [0.8, 3, 0.6, 0], [2, 2.4, 0.4, 0], [0, 3.2, 1.2, 0], [0.4, 3, 1, 0], [1.6, 2.4, 1, 0], [0, 3.2, 1.6, 0]),
    traits: [
      { trait: 'linksOff', params: {}, from: 0.7 },
      { trait: 'tiring', params: { factor: 1.35 }, from: 0.7 },
    ],
    hardenings: [
      hardening('headwind', { trait: 'demandScale', params: { factor: 1.25, force: 'tempo' } }),
      hardening('missed-aid-station', { trait: 'stockLeaks', params: { share: 0.25 } }, { trait: 'demandScale', params: { factor: 1.08 } }),
      hardening('heat', { trait: 'poorRest', params: { factor: 0.6 } }, { trait: 'tiring', params: { factor: 1.25 } }),
    ],
  },
  {
    id: 'empty-page', kind: 'boss', model: 'empty-page', theme: 'empty-page', scale: 8.2,
    phases: phases(8, [0, 0, 0, 0.7], [0, 0, 0, 1.3], [0.8, 1.4, 0, 1.4], [1.6, 2.1, 0.5, 0.6], [1.8, 2.2, 0.5, 0.6], [1.2, 2.8, 0.6, 0.6], [1.6, 2.5, 0.6, 0.8]),
    traits: [
      { trait: 'emptyStart', params: {} },
      { trait: 'frozenUntil', params: { force: 'focus', amount: 24, output: 0.12 } },
    ],
    hardenings: [
      hardening('deadline', { trait: 'demandGrows', params: { perPhase: 0.04 } }),
      hardening('inner-critic', { trait: 'shortageBuilds', params: { growth: 0.2 } }),
      hardening('small-desk', { trait: 'stockSize', params: { factor: 0.5 } }),
    ],
  },
  {
    id: 'eight-headed', kind: 'boss', model: 'eight-headed', theme: 'eight-headed', scale: 6.85,
    phases: phases(6, [0, 3, 1.4, 0], [3.4, 1.2, 0.3, 0.3], [1.4, 1.4, 0, 2.2], [0, 4.6, 0.4, 0.4], [2.6, 0.6, 1.8, 0], [3.4, 1.4, 0.3, 0.3], [2.2, 2.8, 0, 0.6], [0.8, 0.6, 0, 3.8]),
    traits: [{ trait: 'fatigueStays', params: {} }],
    hardenings: [
      hardening('ninth-head', { trait: 'reserveSize', params: { factor: 0.75 } }),
      hardening('sick-teammate', { trait: 'partOut', params: { part: 'sleeper' } }),
      hardening('warm-hall', { trait: 'tiring', params: { factor: 1.2 } }),
    ],
  },
];
