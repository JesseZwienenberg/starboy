import type { AbilityDef, ElementId, PlayerStep } from '../../contracts/fight/index.ts';
import { buff, hit } from './steps.ts';

export const abilities: readonly AbilityDef[] = [
  { id: 'sting', element: 'vibora', tags: ['strike', 'quick', 'status'], cost: { breath: 12 }, cooldown: 40, fatigue: 0.05, known: true, steps: [hit('venom', 0.9, 0, { hits: 2, builds: 1.5 }), { do: 'gain', resource: 'focus', amount: 8 }] },
  { id: 'smash-return', element: 'vibora', tags: ['strike', 'heavy'], cost: { focus: 35 }, cooldown: 90, fatigue: 0.1, known: true, steps: [hit('venom', 3.6, 0, { perStatus: { status: 'poisoned', bonus: 0.15 }, whenOpen: 0.6 })] },
  { id: 'sidestep', element: 'vibora', tags: ['defence', 'quick'], cost: { breath: 8 }, cooldown: 130, fatigue: 0.04, steps: [{ do: 'evade', ticks: 22 }, { do: 'gain', resource: 'focus', amount: 12 }] },
  { id: 'steady-burn', element: 'diesel', tags: ['spell', 'status'], cost: { breath: 16 }, cooldown: 50, fatigue: 0.05, known: true, steps: [hit('fire', 0.2, 0.45, { hits: 4, builds: 1.3 })] },
  { id: 'overtake', element: 'diesel', tags: ['support'], cost: { focus: 30 }, cooldown: 200, fatigue: 0.06, known: true, steps: [buff('overtake', 'attackSpeed', 0.6, 90), buff('overtake-haste', 'haste', 0.25, 90, 'add')] },
  { id: 'long-run', element: 'diesel', tags: ['heal', 'support'], cost: { breath: 15 }, cooldown: 220, fatigue: 0.03, steps: [buff('long-run', 'regen', 3, 120), { do: 'rest', element: 'all', share: 0.1 }] },
  { id: 'wave', element: 'swimmer', tags: ['spell', 'status'], cost: { breath: 18 }, cooldown: 60, fatigue: 0.05, known: true, steps: [hit('water', 0, 1.7, { to: 'all', builds: 1.4 })] },
  { id: 'dive', element: 'swimmer', tags: ['defence'], cost: { breath: 15 }, cooldown: 160, fatigue: 0.05, known: true, steps: [{ do: 'evade', ticks: 25 }, { do: 'shield', amount: { abilityPower: 0.7 } }] },
  { id: 'deep-breath', element: 'swimmer', tags: ['support'], cost: { focus: 20 }, cooldown: 220, fatigue: 0.02, steps: [{ do: 'gain', resource: 'breath', amount: 45 }] },
  { id: 'hammer', element: 'smith', tags: ['strike', 'heavy'], cost: { breath: 24 }, cooldown: 60, cast: 8, fatigue: 0.1, known: true, steps: [hit('impact', 2.9, 0, { breaks: 2.5, builds: 1.3 })] },
  { id: 'anvil-guard', element: 'smith', tags: ['defence'], cost: { breath: 12 }, cooldown: 140, fatigue: 0.05, known: true, steps: [{ do: 'guard', share: 0.85, ticks: 28, riposte: [hit('impact', 3.2, 0, { breaks: 3 })] }] },
  { id: 'glowing-blow', element: 'smith', tags: ['strike', 'heavy'], cost: { focus: 40 }, cooldown: 120, cast: 10, fatigue: 0.16, steps: [hit('impact', 4.6, 0, { breaks: 3, perStatus: { status: 'burning', bonus: 0.12 }, whenOpen: 0.6 })] },
  { id: 'lullaby', element: 'sleeper', tags: ['spell', 'status'], cost: { breath: 16 }, cooldown: 90, fatigue: 0.03, known: true, steps: [hit('dream', 0, 1.7, { builds: 1.6 }), { do: 'interrupt', strength: 2 }] },
  { id: 'nap', element: 'sleeper', tags: ['heal', 'support'], cost: { breath: 10 }, cooldown: 200, cast: 10, fatigue: 0, known: true, steps: [{ do: 'heal', amount: { base: 10, abilityPower: 0.3 } }, { do: 'rest', element: 'all', share: 0.25 }] },
  { id: 'dream-veil', element: 'sleeper', tags: ['defence', 'spell'], cost: { focus: 30 }, cooldown: 180, fatigue: 0.03, steps: [{ do: 'shield', amount: { abilityPower: 1.3 } }] },
  { id: 'pepper', element: 'cook', tags: ['spell', 'status', 'quick'], cost: { breath: 10 }, cooldown: 45, fatigue: 0.03, known: true, steps: [hit('spice', 0.3, 0.8, { builds: 1.8 })] },
  { id: 'broth', element: 'cook', tags: ['heal'], cost: { breath: 5 }, cooldown: 160, fatigue: 0.03, known: true, steps: [{ do: 'heal', amount: { base: 7.5, abilityPower: 0.2 } }, { do: 'gain', resource: 'breath', amount: 20 }] },
  { id: 'clear-the-table', element: 'cook', tags: ['heal', 'defence'], cost: { focus: 25 }, cooldown: 150, fatigue: 0.03, steps: [{ do: 'clearDelayed', share: 0.8, heals: 0.25 }, { do: 'burstStatus', status: 'any', factor: 1.4 }] },
];
export const bursts: readonly AbilityDef[] = ([
  ['vibora', [hit('venom', 5, 0, { hits: 2, builds: 2 })]],
  ['diesel', [hit('fire', 2, 4, { hits: 2, builds: 2 }), { do: 'rest', element: 'all', share: 0.4 }]],
  ['swimmer', [hit('water', 0, 6, { to: 'all', builds: 2 }), { do: 'gain', resource: 'breath', amount: 60 }]],
  ['smith', [hit('impact', 9, 0, { breaks: 8 })]],
  ['sleeper', [hit('dream', 0, 5, { builds: 3 }), { do: 'heal', amount: { abilityPower: 0.9 } }]],
  ['cook', [hit('spice', 0, 4, { builds: 2 }), { do: 'burstStatus', status: 'any', factor: 2 }, { do: 'heal', amount: { abilityPower: 0.5 } }]],
] as [ElementId, PlayerStep[]][]).map(([element, steps]) => ({ id: `burst-${element}`, element, tags: ['heavy'], cost: {}, cooldown: 0, fatigue: 0, steps }));
