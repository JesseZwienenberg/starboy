/**
 * The examples from docs/BRIEF.md written as data. They show that the contracts can
 * hold them, and how. The numbers are placeholders: the Motor thread sets the real ones.
 */
import type {
  AttemptLog, BigStarDef, BossDef, Build, ChallengeDef, DuoStarDef, Effect, HardeningDef, ItemDef,
  Order, Phase, RegionId, SaveState, SkyMap, SmallStarKindDef,
} from '../../src/contracts/index.ts';

const big = (region: RegionId, id: string, ...effects: Effect[]): BigStarDef => ({ id, region, effects });

export const bigStars: BigStarDef[] = [
  big('padel', 'venom-tail', { kind: 'rule', rule: 'venomTail', params: { every: 3, factor: 2, focusCost: 1.2 } }),
  big('padel', 'off-the-fence',
    { kind: 'rule', rule: 'offTheFence', params: { every: 3 } },
    { kind: 'stat', stat: 'reserveMax', op: 'percent', value: -0.1 }),
  big('padel', 'left-side',
    { kind: 'stat', stat: 'output', op: 'percent', value: 0.4, part: 'vibora', when: { position: 'first' } },
    { kind: 'stat', stat: 'output', op: 'percent', value: -0.1, part: 'vibora' }),
  big('running', 'diesel', { kind: 'rule', rule: 'noRestStreak', params: { gainPerPhase: 0.1, maxPhases: 8 } }),
  big('running', 'second-wind', { kind: 'rule', rule: 'secondWind', params: { below: 0.25, breath: 20 } }),
  big('running', 'long-line',
    { kind: 'stat', stat: 'demand', op: 'percent', value: -0.18, when: { phase: 'long' } },
    { kind: 'stat', stat: 'demand', op: 'percent', value: 0.08, when: { phase: 'short' } }),
  big('swimming', 'under-water', { kind: 'rule', rule: 'underWater', params: { ticks: 3 } }),
  big('swimming', 'turning-point', { kind: 'rule', rule: 'turningPoint', params: { factor: 2 } }),
  big('swimming', 'streamline', { kind: 'rule', rule: 'standIn', params: { short: 'tempo', from: 'breath' } }),
  big('crossfit', 'anvil', { kind: 'rule', rule: 'anvil', params: { part: 'smith', share: 0.6 } }),
  big('crossfit', 'glowing-iron', {
    kind: 'rule', rule: 'glowingIron',
    params: { part: 'smith', gainPerTick: 0.05, maxTicks: 14, drains: 'focus', drainPerTick: 0.4 },
  }),
  big('crossfit', 'callus',
    { kind: 'rule', rule: 'callus', params: { perPhase: 1 } },
    { kind: 'stat', stat: 'recovery', op: 'percent', value: -0.1 }),
  big('sleep', 'hibernation', { kind: 'rule', rule: 'hibernation', params: { below: 0.25, reserveBack: 0.5 } }),
  big('sleep', 'dream-charge', { kind: 'rule', rule: 'dreamCharge', params: { part: 'sleeper', idleTurns: 3, rest: 9, burst: 3 } }),
  big('sleep', 'deep-night',
    { kind: 'stat', stat: 'reserveMax', op: 'percent', value: 0.15 },
    { kind: 'stat', stat: 'startStock', op: 'percent', value: -0.5 }),
  big('food', 'pantry', { kind: 'rule', rule: 'pantry', params: { share: 0.35 } }),
  big('food', 'leftovers', { kind: 'rule', rule: 'leftovers', params: { loss: 0.2 } }),
  big('food', 'big-breakfast', { kind: 'rule', rule: 'bigBreakfast', params: { phases: 1 } }),
];

export const duoStar: DuoStarDef = {
  id: 'padel-sleep',
  regions: ['padel', 'sleep'],
  effects: [{ kind: 'rule', rule: 'duoWhileIdle', params: { strong: 'vibora', idle: 'sleeper', gain: 0.25 } }],
};

export const smallKinds: SmallStarKindDef[] = [
  { id: 'deep-pockets', effects: [{ kind: 'stat', stat: 'stockCap', op: 'percent', value: 0.03 }] },
  { id: 'front-runner', effects: [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.08, when: { position: 'first' } }] },
  { id: 'long-breath', effects: [{ kind: 'stat', stat: 'fatigueGain', op: 'percent', value: -0.05, when: { phase: 'long' } }] },
  { id: 'after-the-smith', effects: [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.07, when: { after: 'smith' } }] },
];

const phases = (ticks: number, ...demands: Phase['demand'][]): Phase[] => demands.map((demand) => ({ ticks, demand }));
const hardening = (id: string, ...traits: HardeningDef['traits']): HardeningDef => ({ id, traits });

export const bosses: BossDef[] = [
  {
    id: 'tennis-player', kind: 'boss', model: 'tennis-player', theme: 'tennis-player', scale: 3.17,
    phases: phases(8, [0, 2, 0, 2.2], [0, 2, 0.6, 2.2], [1, 2, 0, 2.2], [0, 2, 0.8, 2.4], [1, 2.2, 0, 2.4], [1, 2, 0.6, 2.6], [0, 2.6, 0.6, 2.8], [1, 2.6, 0.6, 2.8]),
    traits: [
      { trait: 'shortageHurts', params: { factor: 1.6 } },
      { trait: 'returnsOverflow', params: { share: 0.9, max: 6 } },
    ],
    hardenings: [
      hardening('fifth-set', { trait: 'demandScale', params: { factor: 1.4 }, from: 0.75 }),
      hardening('left-handed', { trait: 'rowReversed', params: {} }),
      hardening('no-coaching', { trait: 'ordersLimited', params: { count: 0 } }),
    ],
  },
  {
    id: 'the-wall', kind: 'boss', model: 'the-wall', theme: 'the-wall', scale: 3.15,
    phases: phases(10, [0, 3.4, 0.6, 0], [0, 3.4, 1, 0], [1.6, 2.6, 1, 0], [0, 3.4, 1.2, 1], [0, 3.4, 1.8, 1.6]),
    traits: [
      { trait: 'linksOff', params: {}, from: 0.7 },
      { trait: 'tiring', params: { factor: 1.35 }, from: 0.7 },
    ],
    hardenings: [
      hardening('headwind', { trait: 'demandScale', params: { factor: 1.2, force: 'tempo' } }),
      hardening('missed-aid-station', { trait: 'stockLeaks', params: { share: 0.05 } }),
      hardening('heat', { trait: 'poorRest', params: { factor: 0.7 } }),
    ],
  },
  {
    id: 'empty-page', kind: 'boss', model: 'empty-page', theme: 'empty-page', scale: 3.11,
    phases: phases(8, [0, 0, 0, 1], [0, 0, 0, 2.2], [0, 1.4, 0, 3], [3, 0, 1.2, 2.2], [2, 2, 1, 3]),
    traits: [
      { trait: 'emptyStart', params: {} },
      { trait: 'frozenUntil', params: { force: 'focus', amount: 42, output: 0.12 } },
    ],
    hardenings: [
      hardening('deadline', { trait: 'demandGrows', params: { perPhase: 0.06 } }),
      hardening('inner-critic', { trait: 'shortageBuilds', params: { growth: 0.1 } }),
      hardening('small-desk', { trait: 'stockSize', params: { factor: 0.6 } }),
    ],
  },
  {
    id: 'eight-headed', kind: 'boss', model: 'eight-headed', theme: 'eight-headed', scale: 2.34,
    phases: phases(6, [0, 1.5, 4, 0], [5, 1, 0, 0], [5, 1, 0, 0], [1, 3, 1.5, 0], [0, 1, 4.5, 0], [4.5, 2, 0, 0], [3.5, 2.5, 0, 0.5], [1.5, 0, 0, 5]),
    traits: [{ trait: 'fatigueStays', params: {} }],
    hardenings: [
      hardening('ninth-head', { trait: 'reserveSize', params: { factor: 0.75 } }),
      hardening('sick-teammate', { trait: 'partOut', params: { part: 'sleeper' } }),
      hardening('warm-hall', { trait: 'tiring', params: { factor: 1.2 } }),
    ],
  },
];

export const firstChallenge: ChallengeDef = {
  id: 'tuesday-training', kind: 'ordinary', scale: 1, partCount: 2, traits: [],
  phases: phases(5, [0, 2, 0, 0], [2, 1, 0, 0], [0, 3, 0, 0]),
};

export const item: ItemDef = {
  id: 'last-banana',
  slot: 'part',
  levels: [
    [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.1, when: { phase: 'last' } }],
    [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.13, when: { phase: 'last' } }],
    [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.16, when: { phase: 'last' } }],
    [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.19, when: { phase: 'last' } }],
    [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.22, when: { phase: 'last' } }],
  ],
  choices: {
    3: [
      [{ kind: 'stat', stat: 'fatigueGain', op: 'percent', value: -0.1 }],
      [{ kind: 'stat', stat: 'linkStrength', op: 'percent', value: 0.15 }],
    ],
    5: [
      [{ kind: 'rule', rule: 'callus', params: { perPhase: 1 } }],
      [{ kind: 'stat', stat: 'output', op: 'percent', value: 0.2, when: { reserveBelow: 0.3 } }],
    ],
  },
};

export const orders: [Order, Order, Order] = [
  { when: { if: 'reserveBelow', share: 0.4 }, then: { do: 'allOut' } },
  { when: { if: 'partTired', part: 'smith' }, then: { do: 'rest', part: 'smith' } },
  { when: { if: 'phaseWants', force: 'breath' }, then: { do: 'deliver', force: 'breath' } },
];

export const sky: SkyMap = {
  stars: [
    { kind: 'heart', id: 'heart', x: 0, y: 0 },
    { kind: 'small', id: 'padel-1', region: 'padel', x: 0, y: 1.2, smallKind: 'front-runner' },
    { kind: 'big', id: 'padel-2', region: 'padel', x: 0, y: 1.8, bigStar: 'left-side' },
    { kind: 'duo', id: 'padel-sleep-1', region: 'padel', otherRegion: 'sleep', x: 1, y: 1.6, duoStar: 'padel-sleep' },
    { kind: 'small', id: 'tennis-player-1', region: 'padel', x: 0, y: 11, smallKind: 'deep-pockets', fromBoss: 'tennis-player' },
  ],
  paths: [['heart', 'padel-1'], ['padel-1', 'padel-2'], ['padel-1', 'padel-sleep-1'], ['padel-2', 'tennis-player-1']],
};

export const build: Build = {
  stars: { 'padel-1': 'padel', 'padel-2': 'plain', 'padel-sleep-1': 'white' },
  parts: ['vibora', 'smith', 'diesel', 'sleeper'],
  orders,
  partItems: { diesel: 'last-banana' },
};

export const log: AttemptLog = {
  result: { won: false, reached: 0.5, reserveLeft: 0, lastPhase: 0 },
  stockCap: [14, 14, 14, 14],
  ticks: [
    {
      tick: 0, phase: 0, demand: [0, 3, 0, 0], stock: [4.2, 0, 0, 0], shortage: [0, 1.4, 0, 0], overflow: [0, 0, 0, 0], reserve: 0.6,
      parts: [
        { part: 'smith', state: 'working', made: [4.2, 0, 0, 0], rest: 0, fatigue: 0.07 },
        { part: 'diesel', state: 'working', made: [0, 1.6, 0, 0], rest: 0, fatigue: 0.06, received: 'heat' },
      ],
      events: [{ type: 'orderStarted', order: 0 }],
    },
    {
      tick: 1, phase: 0, demand: [0, 3, 0, 0], stock: [4.2, 0, 0, 0], shortage: [0, 3, 0, 0], overflow: [0, 0, 0, 0], reserve: 0,
      parts: [
        { part: 'smith', state: 'idle', made: [0, 0, 0, 0], rest: 0, fatigue: 0.03 },
        { part: 'diesel', state: 'exhausted', made: [0, 0, 0, 0], rest: 0, fatigue: 0.95 },
      ],
      events: [],
    },
  ],
};

export const save: SaveState = {
  version: 1, rulesVersion: 1, dustEarned: 40, firstDay: '2030-01-01',
  pointsEarned: { plain: 32, padel: 1, white: 1 },
  days: { '2030-01-01': { activities: ['padel', 'cooking'], color: 'padel' }, '2030-01-02': { activities: ['together'], color: 'white' } },
  current: build,
  builds: [{ id: 'b1', name: 'Voorbeeld', build }],
  items: [{ item: 'last-banana', level: 3, choices: { 3: 1 } }],
  moments: [],
  challenges: { 'tennis-player': { best: 0.31, milestones: [0.25], won: false, hardeningsBeaten: [] } },
  discoveries: [], introduced: ['parts'], monthlyBuilds: [{ month: '2030-01', rulesVersion: 1, build }],
  settings: { music: true, sound: true, motion: 'system', explanations: true },
};
