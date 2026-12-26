/** Bosses are data only. For now the one of the playable proof; the others follow from `tools/fight-proof/data.ts`. */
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
