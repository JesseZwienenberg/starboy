/** Placeholder data for the proof, from before the fight went in turns: here attacks still take time. It shows that the contracts can hold the design; the numbers are a starting point. */
import type {
  AbilityDef, AttackDef, DamageType, ElementDef, ElementId, FightBossDef, FightHardeningDef, FightPhase, FoeDef, LinkDef, PlainStat,
  PlayerStep, ReactionDef, StatEffect, StatId, StatusDef, StatusId,
} from '../../src/contracts/fight/index.ts';

export interface TimedAttack extends AttackDef { windup: number; recovery: number }
export interface TimedPhase extends FightPhase { between: number }
export type TimedBoss = Omit<FightBossDef, 'attacks' | 'phases'> & { attacks: readonly TimedAttack[]; phases: readonly TimedPhase[] };
export interface TimedStyle { reaction: number; answers: boolean; chains: boolean }

export const BASE: Readonly<Record<PlainStat, number>> = {
  power: 100, abilityPower: 100, attackSpeed: 0.8, haste: 0, critChance: 0.1, critDamage: 0.5, armorPierce: 0, resistPierce: 0,
  statusPower: 1, statusDuration: 1, breakPower: 1,
  maxHp: 1000, regen: 2, healPower: 1, lifesteal: 0, armor: 30, evasion: 0.05, maxShield: 0, shieldRecharge: 0.2, shieldWait: 5,
  delay: 0, guardPower: 0,
  maxBreath: 100, breathRegen: 6, maxFocus: 100, focusGain: 1, startFocus: 0, fatigueGain: 1, fatigueRecovery: 0.02,
  linkPower: 1, chainTime: 6, dodgeCharges: 2, dodgeRecharge: 14,
};

const buff = (id: string, stat: StatId, value: number, ticks: number): PlayerStep =>
  ({ do: 'buff', id, ticks, effects: [{ kind: 'stat', stat, op: 'increase', value } satisfies StatEffect] });
const hit = (type: DamageType, power: number, abilityPower = 0, more: Partial<Extract<PlayerStep, { do: 'damage' }>> = {}): PlayerStep =>
  ({ do: 'damage', type, amount: { power, abilityPower }, ...more });

export const elements: readonly ElementDef[] = [
  { id: 'vibora', region: 'padel', type: 'venom', link: 'spin', lead: { power: 0.32, onHit: [{ do: 'gain', resource: 'focus', amount: 2 }] }, burst: 'burst-vibora' },
  { id: 'diesel', region: 'running', type: 'fire', link: 'rhythm', lead: { power: 0.36, onHit: [{ do: 'gain', resource: 'breath', amount: 1 }] }, burst: 'burst-diesel' },
  { id: 'swimmer', region: 'swimming', type: 'water', link: 'oxygen', lead: { power: 0.32, onHit: [{ do: 'gain', resource: 'breath', amount: 2 }] }, burst: 'burst-swimmer' },
  { id: 'smith', region: 'crossfit', type: 'impact', link: 'heat', lead: { power: 0.45, onHit: [] }, burst: 'burst-smith' },
  { id: 'sleeper', region: 'sleep', type: 'dream', link: 'calm', lead: { power: 0.3, onHit: [{ do: 'rest', element: 'mostTired', share: 0.01 }] }, burst: 'burst-sleeper' },
  { id: 'cook', region: 'food', type: 'spice', link: 'nourishment', lead: { power: 0.3, onHit: [{ do: 'heal', amount: { abilityPower: 0.04 } }] }, burst: 'burst-cook' },
];

export const abilities: readonly AbilityDef[] = [
  { id: 'sting', element: 'vibora', tags: ['strike', 'quick', 'status'], cost: { breath: 12 }, cooldown: 40, fatigue: 0.05, known: true, steps: [hit('venom', 0.9, 0, { hits: 2, builds: 1.5 }), { do: 'gain', resource: 'focus', amount: 8 }] },
  { id: 'smash-return', element: 'vibora', tags: ['strike', 'heavy'], cost: { focus: 35 }, cooldown: 90, fatigue: 0.1, known: true, steps: [hit('venom', 3.6, 0, { perStatus: { status: 'poisoned', bonus: 0.15 } })] },
  { id: 'sidestep', element: 'vibora', tags: ['defence', 'quick'], cost: { breath: 8 }, cooldown: 130, fatigue: 0.04, steps: [{ do: 'evade', ticks: 22 }, { do: 'gain', resource: 'focus', amount: 12 }] },
  { id: 'steady-burn', element: 'diesel', tags: ['spell', 'status'], cost: { breath: 16 }, cooldown: 50, fatigue: 0.05, known: true, steps: [hit('fire', 0.2, 0.45, { hits: 4, builds: 1.3 })] },
  { id: 'overtake', element: 'diesel', tags: ['support'], cost: { breath: 20 }, cooldown: 200, fatigue: 0.06, known: true, steps: [buff('overtake', 'attackSpeed', 0.6, 90), buff('overtake-haste', 'haste', 0.25, 90)] },
  { id: 'long-run', element: 'diesel', tags: ['heal', 'support'], cost: { breath: 15 }, cooldown: 220, fatigue: 0.03, steps: [buff('long-run', 'regen', 6, 120), { do: 'rest', element: 'all', share: 0.1 }] },
  { id: 'wave', element: 'swimmer', tags: ['spell', 'status'], cost: { breath: 18 }, cooldown: 60, fatigue: 0.05, known: true, steps: [hit('water', 0, 1.7, { to: 'all', builds: 1.4 })] },
  { id: 'dive', element: 'swimmer', tags: ['defence'], cost: { breath: 15 }, cooldown: 160, fatigue: 0.05, known: true, steps: [{ do: 'evade', ticks: 25 }, { do: 'shield', amount: { abilityPower: 1 } }] },
  { id: 'deep-breath', element: 'swimmer', tags: ['support'], cost: {}, cooldown: 220, fatigue: 0.02, steps: [{ do: 'gain', resource: 'breath', amount: 45 }] },
  { id: 'hammer', element: 'smith', tags: ['strike', 'heavy'], cost: { breath: 24 }, cooldown: 60, cast: 8, fatigue: 0.1, known: true, steps: [hit('impact', 2.9, 0, { breaks: 2.5, builds: 1.3 })] },
  { id: 'anvil-guard', element: 'smith', tags: ['defence'], cost: { breath: 12 }, cooldown: 140, fatigue: 0.05, known: true, steps: [{ do: 'guard', share: 0.75, ticks: 28, riposte: [hit('impact', 2, 0, { breaks: 2 })] }] },
  { id: 'glowing-blow', element: 'smith', tags: ['strike', 'heavy'], cost: { focus: 40 }, cooldown: 120, cast: 10, fatigue: 0.16, steps: [hit('impact', 4.6, 0, { breaks: 3, perStatus: { status: 'burning', bonus: 0.12 } })] },
  { id: 'lullaby', element: 'sleeper', tags: ['spell', 'status'], cost: { breath: 16 }, cooldown: 90, fatigue: 0.03, known: true, steps: [hit('dream', 0, 1.7, { builds: 1.6 }), { do: 'interrupt', strength: 2 }] },
  { id: 'nap', element: 'sleeper', tags: ['heal', 'support'], cost: { breath: 10 }, cooldown: 200, cast: 10, fatigue: 0, known: true, steps: [{ do: 'heal', amount: { base: 40, abilityPower: 1.1 } }, { do: 'rest', element: 'all', share: 0.25 }] },
  { id: 'dream-veil', element: 'sleeper', tags: ['defence', 'spell'], cost: { breath: 20 }, cooldown: 180, fatigue: 0.03, steps: [{ do: 'shield', amount: { abilityPower: 2 } }] },
  { id: 'pepper', element: 'cook', tags: ['spell', 'status', 'quick'], cost: { breath: 10 }, cooldown: 45, fatigue: 0.03, known: true, steps: [hit('spice', 0.3, 0.8, { builds: 1.8 })] },
  { id: 'broth', element: 'cook', tags: ['heal'], cost: { breath: 5 }, cooldown: 160, fatigue: 0.03, known: true, steps: [{ do: 'heal', amount: { base: 30, abilityPower: 0.8 } }, { do: 'gain', resource: 'breath', amount: 20 }] },
  { id: 'clear-the-table', element: 'cook', tags: ['heal', 'defence'], cost: { breath: 14 }, cooldown: 150, fatigue: 0.03, steps: [{ do: 'clearDelayed', share: 0.8, heals: 0.4 }, { do: 'burstStatus', status: 'any', factor: 1.4 }] },
];
export const bursts: readonly AbilityDef[] = ([
  ['vibora', [hit('venom', 5, 0, { hits: 2, builds: 2 })]],
  ['diesel', [hit('fire', 2, 4, { hits: 2, builds: 2 }), { do: 'rest', element: 'all', share: 0.4 }]],
  ['swimmer', [hit('water', 0, 6, { to: 'all', builds: 2 }), { do: 'gain', resource: 'breath', amount: 60 }]],
  ['smith', [hit('impact', 9, 0, { breaks: 8 })]],
  ['sleeper', [hit('dream', 0, 5, { builds: 3 }), { do: 'heal', amount: { abilityPower: 3 } }]],
  ['cook', [hit('spice', 0, 4, { builds: 2 }), { do: 'burstStatus', status: 'any', factor: 2 }, { do: 'heal', amount: { abilityPower: 1.5 } }]],
] as [ElementId, PlayerStep[]][]).map(([element, steps]) => ({ id: `burst-${element}`, element, tags: ['heavy'], cost: {}, cooldown: 0, fatigue: 0, steps }));

export const links: readonly LinkDef[] = [
  { id: 'spin', gives: { kind: 'ability', for: {}, also: [{ do: 'gain', resource: 'focus', amount: 6 }], strength: 0.12 } },
  { id: 'rhythm', gives: { kind: 'ability', for: {}, cooldown: -0.35 } },
  { id: 'oxygen', gives: { kind: 'ability', for: {}, cost: -0.7 } },
  { id: 'heat', gives: { kind: 'ability', for: {}, strength: 0.45, fatigue: 0.8 } },
  { id: 'calm', gives: { kind: 'ability', for: {}, fatigue: -1, also: [{ do: 'heal', amount: { abilityPower: 0.12 } }] } },
  { id: 'nourishment', gives: { kind: 'ability', for: {}, strength: 0.15, also: [{ do: 'shield', amount: { abilityPower: 0.25 } }] } },
];

export const statuses: readonly StatusDef[] = [
  { id: 'cracked', type: 'impact', threshold: 420, ticks: 120, maxStacks: 3, perStack: { softens: 0.22 } },
  { id: 'burning', type: 'fire', threshold: 300, ticks: 80, maxStacks: 3, perStack: { damage: 0.22 } },
  { id: 'soaked', type: 'water', threshold: 320, ticks: 100, maxStacks: 2, perStack: { slows: 0.1 } },
  { id: 'poisoned', type: 'venom', threshold: 260, ticks: 120, maxStacks: 5, perStack: { damage: 0.1 } },
  { id: 'drowsy', type: 'dream', threshold: 320, ticks: 90, maxStacks: 3, perStack: { weakens: 0.08 } },
  { id: 'seasoned', type: 'spice', threshold: 220, ticks: 120, maxStacks: 3, perStack: { enriches: 0.3 } },
];
const react = (id: string, a: StatusId, b: StatusId, ...steps: PlayerStep[]): ReactionDef => ({ id, of: [a, b], steps });
/** Fifteen pairs: every combination of elements has something to look for. */
export const reactions: readonly ReactionDef[] = [
  react('steam', 'burning', 'soaked', hit('water', 0, 1.2, { to: 'all' }), { do: 'evade', ticks: 8 }),
  react('flash', 'burning', 'poisoned', hit('fire', 1.2, 1.2)),
  react('forge', 'burning', 'cracked', hit('impact', 2, 0, { breaks: 5 })),
  react('fever-dream', 'burning', 'drowsy', hit('dream', 0, 1.6), { do: 'gain', resource: 'focus', amount: 15 }),
  react('flambe', 'burning', 'seasoned', hit('fire', 0, 2.2)),
  react('undertow', 'soaked', 'poisoned', hit('venom', 0.8, 1), { do: 'gain', resource: 'breath', amount: 15 }),
  react('frost-crack', 'soaked', 'cracked', hit('impact', 1.6, 0.6, { breaks: 3 })),
  react('deep-sleep', 'soaked', 'drowsy', { do: 'interrupt', strength: 3 }, hit('dream', 0, 1)),
  react('stock', 'soaked', 'seasoned', { do: 'heal', amount: { abilityPower: 0.6 } }, hit('water', 0, 0.8)),
  react('open-wound', 'cracked', 'poisoned', hit('venom', 2.2, 0)),
  react('knock-out', 'cracked', 'drowsy', hit('impact', 1.2, 0.6, { breaks: 6 })),
  react('tenderised', 'cracked', 'seasoned', hit('impact', 1.8, 0.4)),
  react('nightmare', 'poisoned', 'drowsy', hit('dream', 0.8, 1.2)),
  react('marinade', 'poisoned', 'seasoned', hit('venom', 1, 1)),
  react('midnight-snack', 'drowsy', 'seasoned', { do: 'heal', amount: { abilityPower: 0.7 } }, { do: 'rest', element: 'all', share: 0.1 }),
];

const attack = (id: string, weight: AttackDef['weight'], windup: number, type: DamageType, damage: number, answers: AttackDef['answers'], more: Partial<TimedAttack> = {}): TimedAttack =>
  ({ id, weight, windup, recovery: 10, hits: [{ at: 0, type, damage }], answers, motion: 'swing', ...more });
const both = { evade: true, guard: true };
const evadeOnly = { evade: true, guard: false };
const guardOnly = { evade: false, guard: true };
const none = { evade: false, guard: false };
const volley = (type: DamageType, damage: number, count: number, gap: number) => Array.from({ length: count }, (_, i) => ({ at: i * gap, type, damage }));
const hardening = (id: string, ...rules: FightHardeningDef['rules']): FightHardeningDef => ({ id, rules });
const foe = (id: string, hp: number, armor: number, resist: FoeDef['resist'], balance = 100, more: Partial<FoeDef> = {}): FoeDef => ({ id, hp, armor, resist, balance, brokenFor: 40, ...more });

export const bosses: readonly TimedBoss[] = [
  {
    id: 'tennis-player', kind: 'boss', model: 'tennis-player', theme: 'tennis-player', timeLimit: 2700,
    foes: [foe('body', 22000, 40, { venom: -0.25, impact: 0.1, dream: 0.2 }, 130)],
    attacks: [
      attack('rally', 'minor', 8, 'impact', 34, both, { hits: volley('impact', 34, 4, 6), motion: 'swing' }),
      attack('ace', 'deadly', 26, 'impact', 520, evadeOnly, { motion: 'smash', opening: { ticks: 40, bonus: 0.3 } }),
      attack('top-spin', 'major', 22, 'venom', 230, both, { onLand: [{ do: 'ailment', ailment: 'exposed', ticks: 60 }] }),
      attack('ready-stance', 'major', 20, 'impact', 0, none, { hits: [], motion: 'still', recovery: 30 }),
    ],
    phases: [
      { from: 1, script: ['rally', 'top-spin', 'rally', 'ready-stance', 'rally', 'ace'], between: 12 },
      { from: 0.5, script: ['rally', 'top-spin', 'ready-stance', 'rally', 'ace', 'rally', 'ace'], between: 8 },
    ],
    rules: [{ rule: 'returnsWhileReady', params: { attack: 'ready-stance', ticks: 30, share: 0.3 } }],
    hardenings: [
      hardening('fifth-set', { rule: 'bossSpeed', params: { factor: 1.3 }, after: 120 }),
      hardening('left-handed', { rule: 'rowReversed', params: {} }),
      hardening('no-coaching', { rule: 'oneAbilityEach', params: {} }),
    ],
  },
  {
    id: 'the-wall', kind: 'boss', model: 'the-wall', theme: 'the-wall', timeLimit: 2900,
    foes: [foe('body', 20000, 200, { water: -0.25, fire: 0.3, venom: 0.4 }, 200, { statusNeeds: { poisoned: 2 } })],
    attacks: [
      attack('stone-fist', 'major', 35, 'impact', 480, guardOnly, { motion: 'smash', opening: { ticks: 50, bonus: 0.4 } }),
      attack('road-ends', 'deadly', 45, 'impact', 900, both, { motion: 'smash', recovery: 30, opening: { ticks: 60, bonus: 0.5 } }),
      attack('heat-haze', 'major', 30, 'fire', 260, none, { motion: 'breath', onLand: [{ do: 'tire', element: 'all', share: 0.08 }] }),
      attack('stack-up', 'major', 40, 'impact', 0, { evade: false, guard: false, interrupt: 2 }, { hits: [], motion: 'gather', always: [{ do: 'armorFoe', armor: 200, ticks: 200 }] }),
    ],
    phases: [
      { from: 1, script: ['stone-fist', 'heat-haze', 'stack-up', 'road-ends'], between: 35 },
      { from: 0.3, script: ['stone-fist', 'road-ends', 'heat-haze'], between: 25, rules: [{ rule: 'linksOff', params: {} }, { rule: 'tiring', params: { factor: 1.5 } }] },
    ],
    rules: [],
    hardenings: [
      hardening('headwind', { rule: 'bossSpeed', params: { factor: 1.2 } }),
      hardening('missed-aid-station', { rule: 'breathRegen', params: { factor: 0.7 } }),
      hardening('heat', { rule: 'weather', params: { ailment: 'scorched' } }),
    ],
  },
  {
    id: 'empty-page', kind: 'boss', model: 'empty-page', theme: 'empty-page', timeLimit: 2700,
    foes: [foe('body', 19000, 10, { dream: 0.6, fire: -0.35, spice: -0.1 }, 90)],
    attacks: [
      attack('doubt', 'major', 24, 'dream', 150, none, { motion: 'still', ignores: ['shield', 'armor'], onLand: [{ do: 'drain', resource: 'focus', amount: 15 }] }),
      attack('strike-out', 'major', 30, 'dream', 100, { evade: false, guard: false, interrupt: 2 }, { motion: 'sweep', ignores: ['shield'], always: [{ do: 'lock', which: 'lastUsed', ticks: 100 }] }),
      attack('crumple', 'deadly', 30, 'dream', 480, evadeOnly, { motion: 'grab', ignores: ['shield'], opening: { ticks: 40, bonus: 0.3 } }),
      attack('paper-cuts', 'minor', 10, 'dream', 24, both, { motion: 'throw', hits: volley('dream', 24, 6, 4) }),
    ],
    phases: [
      { from: 1, script: ['doubt', 'paper-cuts', 'strike-out', 'doubt', 'crumple'], between: 18 },
      { from: 0.4, script: ['doubt', 'strike-out', 'crumple', 'doubt', 'paper-cuts'], between: 10 },
    ],
    rules: [{ rule: 'hiddenUntilFocus', params: { amount: 50 } }],
    hardenings: [
      hardening('deadline', { rule: 'timeLimit', params: { factor: 0.7 } }),
      hardening('inner-critic', { rule: 'healing', params: { factor: 0.5 } }),
      hardening('small-desk', { rule: 'noShieldRecharge', params: {} }),
    ],
  },
  {
    id: 'eight-headed', kind: 'boss', model: 'eight-headed', theme: 'eight-headed', timeLimit: 2900,
    foes: (['fire', 'impact', 'water', 'venom', 'dream', 'spice', 'fire', 'water'] as const).map((type, i) =>
      foe(`head-${i + 1}`, 2700, type === 'impact' ? 200 : 30, { [type]: 0.7 }, 60)),
    attacks: [
      attack('bite', 'minor', 8, 'impact', 75, both, { motion: 'swing' }),
      attack('fire-breath', 'major', 25, 'fire', 230, evadeOnly, { motion: 'breath' }),
      attack('water-jet', 'major', 25, 'water', 230, evadeOnly, { motion: 'beam' }),
      attack('venom-spit', 'major', 22, 'venom', 200, both, { motion: 'throw', onLand: [{ do: 'ailment', ailment: 'bleeding', ticks: 60 }] }),
      attack('eight-at-once', 'deadly', 45, 'impact', 110, guardOnly, { motion: 'sweep', hits: volley('impact', 110, 6, 2), opening: { ticks: 40, bonus: 0.3 } }),
    ],
    phases: [
      { from: 1, script: ['bite', 'fire-breath', 'bite', 'water-jet', 'bite', 'venom-spit'], between: 12 },
      { from: 0.6, script: ['bite', 'fire-breath', 'venom-spit', 'bite', 'water-jet', 'eight-at-once'], between: 10 },
    ],
    rules: [{ rule: 'fallenAnger', params: { damage: 0.05, speed: 0.03 } }],
    hardenings: [
      hardening('ninth-head', { rule: 'fallenReturns', params: { ticks: 400 } }),
      hardening('sick-teammate', { rule: 'elementOut', params: { element: 'sleeper' } }),
      hardening('warm-hall', { rule: 'tiring', params: { factor: 1.4 } }),
    ],
  },
];

/** One point each, instead of a sky. Grouped so that a build can lean somewhere. */
export const points: readonly { group: 'attack' | 'evasion' | 'armor' | 'shield' | 'delay' | 'life' | 'resist' | 'resources'; gives: Partial<Record<PlainStat | 'resistAll', number>> }[] = [
  { group: 'attack', gives: { power: 7 } }, { group: 'attack', gives: { abilityPower: 7 } }, { group: 'attack', gives: { critChance: 0.05, critDamage: 0.05 } },
  { group: 'attack', gives: { attackSpeed: 0.07 } }, { group: 'attack', gives: { statusPower: 0.12 } }, { group: 'attack', gives: { haste: 0.04, armorPierce: 0.03 } },
  { group: 'evasion', gives: { evasion: 0.045 } }, { group: 'armor', gives: { armor: 28 } }, { group: 'shield', gives: { maxShield: 60 } },
  { group: 'shield', gives: { shieldRecharge: 0.04, shieldWait: -0.15, maxShield: 25 } }, { group: 'delay', gives: { delay: 0.05, healPower: 0.05 } },
  { group: 'life', gives: { maxHp: 65 } }, { group: 'life', gives: { regen: 1.1, maxHp: 15 } }, { group: 'resist', gives: { resistAll: 0.05 } },
  { group: 'resources', gives: { breathRegen: 0.4 } }, { group: 'resources', gives: { focusGain: 0.08, linkPower: 0.06 } }, { group: 'resources', gives: { fatigueGain: -0.05, dodgeRecharge: -0.4 } },
];
