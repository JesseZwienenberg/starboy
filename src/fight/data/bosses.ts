/** Bosses are data only. For now the one of the playable proof; the others follow from `tools/fight-proof/data.ts`. */
import type { AttackDef, DamageType, FightBossDef, FightHardeningDef } from '../../contracts/fight/index.ts';

const attack = (id: string, weight: AttackDef['weight'], windup: number, type: DamageType, damage: number, answers: AttackDef['answers'], more: Partial<AttackDef> = {}): AttackDef =>
  ({ id, weight, windup, recovery: 10, hits: [{ at: 0, type, damage }], answers, motion: 'swing', ...more });
const both = { evade: true, guard: true };
const evadeOnly = { evade: true, guard: false };
const none = { evade: false, guard: false };
const volley = (type: DamageType, damage: number, count: number, gap: number) => Array.from({ length: count }, (_, i) => ({ at: i * gap, type, damage }));
const hardening = (id: string, ...rules: FightHardeningDef['rules']): FightHardeningDef => ({ id, rules });

export const bosses: readonly FightBossDef[] = [
  {
    id: 'tennis-player', kind: 'boss', model: 'tennis-player', theme: 'tennis-player', timeLimit: 2900,
    foes: [{ id: 'body', hp: 96000, armor: 40, resist: { venom: -0.25, impact: 0.1, dream: 0.2 }, balance: 130, brokenFor: 40 }],
    attacks: [
      attack('rally', 'minor', 8, 'impact', 115, both, { hits: volley('impact', 115, 5, 5), motion: 'swing' }),
      attack('ace', 'deadly', 26, 'impact', 780, evadeOnly, { motion: 'smash', opening: { ticks: 40, bonus: 0.6 } }),
      attack('top-spin', 'major', 22, 'venom', 450, both, { onLand: [{ do: 'ailment', ailment: 'exposed', ticks: 60 }] }),
      attack('ready-stance', 'major', 20, 'impact', 0, none, { hits: [], motion: 'still', recovery: 30 }),
    ],
    phases: [
      { from: 1, script: ['rally', 'top-spin', 'ace', 'rally', 'top-spin', 'ready-stance'], between: 6 },
      { from: 0.5, script: ['top-spin', 'ace', 'rally', 'top-spin', 'ace', 'ready-stance'], between: 4 },
    ],
    rules: [{ rule: 'returnsWhileReady', params: { attack: 'ready-stance', ticks: 30, share: 0.3 } }],
    hardenings: [
      hardening('fifth-set', { rule: 'bossSpeed', params: { factor: 1.3 }, after: 120 }),
      hardening('left-handed', { rule: 'rowReversed', params: {} }),
      hardening('no-coaching', { rule: 'oneAbilityEach', params: {} }),
    ],
  },
];
