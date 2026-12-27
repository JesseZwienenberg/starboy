/** Bosses are data only. `bosses` belongs to the first proof, `deepBosses` to the second one with figures. */
import type { AttackDef, DamageType, FightBossDef, FightHardeningDef } from '../../contracts/fight/index.ts';
import { turns } from './steps.ts';

const attack = (id: string, weight: AttackDef['weight'], type: DamageType, damage: number, answers: AttackDef['answers'], more: Partial<AttackDef> = {}): AttackDef =>
  ({ id, weight, hits: [{ at: 0, type, damage }], answers, motion: 'swing', ...more });
const both = { evade: true, guard: true };
const evadeOnly = { evade: true, guard: false };
const none = { evade: false, guard: false };
const volley = (type: DamageType, damage: number, count: number, gap: number) => Array.from({ length: count }, (_, i) => ({ at: i * gap, type, damage }));
const hardening = (id: string, ...rules: FightHardeningDef['rules']): FightHardeningDef => ({ id, rules });

export const bosses: readonly FightBossDef[] = [
  {
    id: 'tennis-player', kind: 'boss', model: 'tennis-player', theme: 'tennis-player', timeLimit: turns(40),
    foes: [{ id: 'body', hp: 37000, armor: 40, resist: { venom: -0.25, impact: 0.1, dream: 0.2 }, balance: 100, brokenFor: turns(1) }],
    attacks: [
      attack('rally', 'minor', 'impact', 50, both, { hits: volley('impact', 50, 5, 2), motion: 'swing' }),
      attack('ace', 'deadly', 'impact', 780, evadeOnly, { motion: 'smash', opening: { ticks: turns(1), bonus: 0.5 } }),
      attack('top-spin', 'major', 'venom', 480, both, { onLand: [{ do: 'ailment', ailment: 'exposed', ticks: turns(1) }] }),
      attack('ready-stance', 'major', 'impact', 0, none, { hits: [], motion: 'still' }),
    ],
    // From one chance to hit hard to the next one to hold back: the order is what a player learns.
    phases: [
      { from: 1, script: ['rally', 'top-spin', 'rally', 'ace', 'rally', 'ready-stance'] },
      { from: 0.5, script: ['top-spin', 'rally', 'ace', 'top-spin', 'rally', 'ready-stance'] },
    ],
    rules: [{ rule: 'returnsWhileReady', params: { attack: 'ready-stance', ticks: turns(1), share: 0.5 } }],
    hardenings: [
      hardening('fifth-set', { rule: 'bossSpeed', params: { factor: 1.3 }, after: 48 }),
      hardening('left-handed', { rule: 'rowReversed', params: {} }),
      hardening('no-coaching', { rule: 'oneAbilityEach', params: {} }),
    ],
  },
];

/** Each asks for something else: this one punishes repeating and greed, the Wall small blows and haste. */
export const deepBosses: readonly FightBossDef[] = [
  {
    id: 'tennis-player', kind: 'boss', model: 'tennis-player', theme: 'tennis-player', timeLimit: turns(40),
    foes: [{ id: 'body', hp: 25000, armor: 40, resist: { venom: 0.2, spice: -0.25, impact: 0.75, water: 0.5, dream: 0.35 }, balance: 100, brokenFor: turns(1) }],
    attacks: [
      attack('rally', 'minor', 'impact', 36, none, { hits: volley('impact', 36, 5, 2), motion: 'swing' }),
      attack('ace', 'deadly', 'impact', 710, evadeOnly, { motion: 'smash', opening: { ticks: turns(1), bonus: 0.25 } }),
      attack('top-spin', 'major', 'venom', 360, both, { onLand: [{ do: 'ailment', ailment: 'exposed', ticks: turns(1) }] }),
      attack('drop-shot', 'major', 'impact', 115, evadeOnly, { motion: 'throw', onLand: [{ do: 'drain', resource: 'breath', amount: 25 }] }),
      attack('ready-stance', 'major', 'impact', 0, none, { hits: [], motion: 'still' }),
    ],
    phases: [
      {
        from: 1, script: ['rally', 'drop-shot', 'ready-stance', 'rally', 'rally'],
        forks: [{ at: 1, when: { sees: 'sign', sign: 'strike' }, instead: 'top-spin' }, { at: 3, when: { sees: 'focusAbove', amount: 40 }, instead: 'ace' }],
      },
      {
        from: 0.5, script: ['top-spin', 'rally', 'top-spin', 'rally', 'rally'],
        forks: [
          { at: 0, when: { sees: 'sign', sign: 'guard' }, instead: 'drop-shot' }, { at: 2, when: { sees: 'focusAbove', amount: 40 }, instead: 'ace' },
          { at: 4, when: { sees: 'sign', sign: 'strike' }, instead: 'ready-stance' },
        ],
      },
    ],
    rules: [
      { rule: 'readsRepeats', params: { turns: 5, weaker: 0.7, share: 0.15 } }, { rule: 'returnsBigHits', params: { above: 0.07, share: 0.35 } },
      { rule: 'growsStronger', params: { perTurn: 0.16 } }, { rule: 'wearsDown', params: { perTurn: 0.2 } },
      { rule: 'returnsWhileReady', params: { attack: 'ready-stance', ticks: turns(1), share: 0.25 } },
    ],
    hardenings: [
      hardening('fifth-set', { rule: 'bossSpeed', params: { factor: 1.3 }, after: 48 }),
      hardening('left-handed', { rule: 'rowReversed', params: {} }),
      hardening('no-coaching', { rule: 'oneAbilityEach', params: {} }),
    ],
  },
  {
    id: 'the-wall', kind: 'boss', model: 'the-wall', theme: 'the-wall', timeLimit: turns(40),
    foes: [{ id: 'body', hp: 18500, armor: 60, resist: { water: -0.2, dream: -0.1, fire: 0.22, spice: 0.5, venom: 0.45, impact: 0.45 }, balance: 150, brokenFor: turns(1) }],
    attacks: [
      attack('stone-fist', 'major', 'impact', 190, { evade: false, guard: true }, { motion: 'smash' }),
      attack('road-ends', 'deadly', 'impact', 650, both, { motion: 'sweep', gathers: 2, opening: { ticks: turns(1), bonus: 0.25 } }),
      attack('heat-haze', 'major', 'fire', 130, none, { motion: 'breath', onLand: [{ do: 'ailment', ailment: 'scorched', ticks: turns(3) }] }),
      attack('stack-up', 'major', 'impact', 0, { evade: false, guard: false, interrupt: 2 }, { hits: [], motion: 'gather', always: [{ do: 'armorFoe', armor: 200, ticks: turns(4) }] }),
    ],
    phases: [
      { from: 1, script: ['stone-fist', 'heat-haze', 'stack-up', 'heat-haze', 'road-ends', 'heat-haze'], forks: [{ at: 2, when: { sees: 'sign', sign: 'breathe' }, instead: 'stone-fist' }] },
      {
        from: 0.2, script: ['road-ends', 'heat-haze', 'stack-up'], forks: [{ at: 1, when: { sees: 'breathBelow', amount: 40 }, instead: 'stone-fist' }],
        rules: [{ rule: 'linksOff', params: {} }],
      },
    ],
    rules: [{ rule: 'absorbsEachMove', params: { amount: 240 } }, { rule: 'growsStronger', params: { perTurn: 0.18 } }, { rule: 'wearsDown', params: { perTurn: 0.13 } }],
    hardenings: [
      hardening('headwind', { rule: 'bossSpeed', params: { factor: 1.2 } }),
      hardening('missed-aid-station', { rule: 'breathRegen', params: { factor: 0.7 } }),
      hardening('heat', { rule: 'weather', params: { ailment: 'scorched' } }),
    ],
  },
];
