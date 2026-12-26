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
    foes: [{ id: 'body', hp: 30000, armor: 40, resist: { venom: -0.25, impact: 0.1, dream: 0.2 }, balance: 100, brokenFor: turns(1) }],
    attacks: [
      attack('rally', 'minor', 'impact', 50, both, { hits: volley('impact', 50, 5, 2), motion: 'swing' }),
      attack('ace', 'deadly', 'impact', 780, evadeOnly, { motion: 'smash', opening: { ticks: turns(1), bonus: 0.5 } }),
      attack('top-spin', 'major', 'venom', 400, both, { onLand: [{ do: 'ailment', ailment: 'exposed', ticks: turns(1) }] }),
      attack('drop-shot', 'major', 'impact', 130, evadeOnly, { motion: 'throw', onLand: [{ do: 'drain', resource: 'breath', amount: 25 }] }),
      attack('ready-stance', 'major', 'impact', 0, none, { hits: [], motion: 'still' }),
    ],
    phases: [
      {
        from: 1, script: ['rally', 'drop-shot', 'ready-stance', 'rally', 'rally'],
        forks: [{ at: 1, when: { sees: 'sign', sign: 'strike' }, instead: 'top-spin' }, { at: 3, when: { sees: 'focusAbove', amount: 40 }, instead: 'ace' }],
      },
      {
        from: 0.5, script: ['top-spin', 'top-spin', 'rally', 'rally'],
        forks: [
          { at: 0, when: { sees: 'sign', sign: 'guard' }, instead: 'drop-shot' }, { at: 1, when: { sees: 'focusAbove', amount: 40 }, instead: 'ace' },
          { at: 3, when: { sees: 'sign', sign: 'strike' }, instead: 'ready-stance' },
        ],
      },
    ],
    rules: [
      { rule: 'readsRepeats', params: { turns: 3, weaker: 0.5, share: 0.15 } }, { rule: 'returnsBigHits', params: { above: 0.08, share: 0.2 } },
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
    foes: [{ id: 'body', hp: 26000, armor: 100, resist: { water: -0.25, fire: 0.3, venom: 0.3 }, balance: 150, brokenFor: turns(1) }],
    attacks: [
      attack('stone-fist', 'major', 'impact', 460, { evade: false, guard: true }, { motion: 'smash' }),
      attack('road-ends', 'deadly', 'impact', 950, both, { motion: 'sweep', gathers: 2, opening: { ticks: turns(1), bonus: 0.5 } }),
      attack('heat-haze', 'major', 'fire', 210, none, { motion: 'breath' }),
      attack('stack-up', 'major', 'impact', 0, { evade: false, guard: false, interrupt: 2 }, { hits: [], motion: 'gather', always: [{ do: 'armorFoe', armor: 200, ticks: turns(4) }] }),
    ],
    phases: [
      { from: 1, script: ['heat-haze', 'stack-up', 'road-ends'], forks: [{ at: 1, when: { sees: 'sign', sign: 'breathe' }, instead: 'stone-fist' }] },
      {
        from: 0.4, script: ['road-ends', 'heat-haze', 'stack-up'], forks: [{ at: 1, when: { sees: 'breathBelow', amount: 40 }, instead: 'stone-fist' }],
        rules: [{ rule: 'linksOff', params: {} }],
      },
    ],
    rules: [{ rule: 'absorbsEachMove', params: { amount: 450 } }],
    hardenings: [
      hardening('headwind', { rule: 'bossSpeed', params: { factor: 1.2 } }),
      hardening('missed-aid-station', { rule: 'breathRegen', params: { factor: 0.7 } }),
      hardening('heat', { rule: 'weather', params: { ailment: 'scorched' } }),
    ],
  },
];
