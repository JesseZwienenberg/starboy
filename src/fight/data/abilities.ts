import type { AbilityDef, ElementId, PlayerStep } from '../../contracts/fight/index.ts';
import { buff, hit, turns } from './steps.ts';

export const abilities: readonly AbilityDef[] = [
  { id: 'sting', element: 'vibora', tags: ['strike', 'quick', 'status'], sign: 'strike', cost: { breath: 14 }, cooldown: turns(2), fatigue: 0.15, known: true, steps: [hit('venom', 1.3, 0, { hits: 2, builds: 1.5 }), { do: 'gain', resource: 'focus', amount: 12 }] },
  { id: 'smash-return', element: 'vibora', tags: ['strike', 'heavy'], sign: 'strike', cost: { focus: 35 }, cooldown: turns(4), fatigue: 0.2, known: true, steps: [hit('venom', 5, 0, { perStatus: { status: 'poisoned', bonus: 0.15 }, whenOpen: 0.5 })] },
  { id: 'sidestep', element: 'vibora', tags: ['defence', 'quick'], sign: 'guard', cost: { breath: 10 }, cooldown: turns(4), fatigue: 0.1, steps: [{ do: 'evade', ticks: turns(1) }, { do: 'gain', resource: 'focus', amount: 20 }] },
  { id: 'steady-burn', element: 'diesel', tags: ['spell', 'status'], sign: 'strike', cost: { breath: 18 }, cooldown: turns(2), fatigue: 0.15, known: true, steps: [hit('fire', 0.25, 0.55, { hits: 4, builds: 1.3 })] },
  { id: 'overtake', element: 'diesel', tags: ['support'], sign: 'craft', cost: { focus: 30 }, cooldown: turns(6), fatigue: 0.1, known: true, steps: [buff('overtake', 'attackSpeed', 1.2, turns(4)), { do: 'speedUp', element: 'all', ticks: turns(1) }] },
  { id: 'long-run', element: 'diesel', tags: ['heal', 'support'], sign: 'breathe', cost: { breath: 10 }, cooldown: turns(6), fatigue: 0.05, steps: [buff('long-run', 'regen', 10, turns(4)), { do: 'rest', element: 'all', share: 0.2 }] },
  { id: 'wave', element: 'swimmer', tags: ['spell', 'status'], sign: 'strike', cost: { breath: 20 }, cooldown: turns(2), fatigue: 0.15, known: true, steps: [hit('water', 0, 3, { to: 'all', builds: 1.4 })] },
  { id: 'dive', element: 'swimmer', tags: ['defence'], sign: 'guard', cost: { breath: 16 }, cooldown: turns(4), fatigue: 0.1, known: true, steps: [{ do: 'evade', ticks: turns(1) }, { do: 'shield', amount: { abilityPower: 0.8 } }] },
  { id: 'deep-breath', element: 'swimmer', tags: ['support'], sign: 'breathe', cost: { focus: 20 }, cooldown: turns(5), fatigue: 0.05, steps: [{ do: 'gain', resource: 'breath', amount: 70 }, { do: 'shield', amount: { abilityPower: 0.6 } }] },
  { id: 'hammer', element: 'smith', tags: ['strike', 'heavy'], sign: 'strike', cost: { breath: 26 }, cooldown: turns(3), cast: 8, fatigue: 0.2, known: true, steps: [hit('impact', 4.4, 0, { breaks: 2.5, builds: 1.3 })] },
  { id: 'anvil-guard', element: 'smith', tags: ['defence'], sign: 'guard', cost: { breath: 14 }, cooldown: turns(4), fatigue: 0.1, known: true, steps: [{ do: 'guard', share: 0.85, ticks: turns(1), riposte: [hit('impact', 3.6, 0, { breaks: 3 })] }] },
  { id: 'glowing-blow', element: 'smith', tags: ['strike', 'heavy'], sign: 'strike', cost: { focus: 40 }, cooldown: turns(4), cast: 10, fatigue: 0.25, steps: [hit('impact', 6.4, 0, { breaks: 3, perStatus: { status: 'burning', bonus: 0.12 }, whenOpen: 0.5 })] },
  { id: 'lullaby', element: 'sleeper', tags: ['spell', 'status'], sign: 'craft', cost: { breath: 18 }, cooldown: turns(2), fatigue: 0.1, known: true, steps: [hit('dream', 0, 2.8, { builds: 1.6 }), { do: 'interrupt', strength: 2 }] },
  { id: 'nap', element: 'sleeper', tags: ['heal', 'support'], sign: 'breathe', cost: { breath: 8 }, cooldown: turns(6), cast: 10, fatigue: 0, known: true, steps: [{ do: 'heal', amount: { base: 90, abilityPower: 0.9 } }, { do: 'rest', element: 'all', share: 0.3 }] },
  { id: 'dream-veil', element: 'sleeper', tags: ['defence', 'spell'], sign: 'guard', cost: { focus: 30 }, cooldown: turns(5), fatigue: 0.1, steps: [{ do: 'shield', amount: { abilityPower: 2.6 } }] },
  { id: 'pepper', element: 'cook', tags: ['spell', 'status', 'quick'], sign: 'craft', cost: { breath: 12 }, cooldown: turns(2), fatigue: 0.1, known: true, steps: [hit('spice', 0.8, 1.5, { builds: 1.8 })] },
  { id: 'broth', element: 'cook', tags: ['heal'], sign: 'breathe', cost: {}, cooldown: turns(5), fatigue: 0.05, known: true, steps: [{ do: 'heal', amount: { base: 60, abilityPower: 0.6 } }, { do: 'gain', resource: 'breath', amount: 35 }] },
  { id: 'clear-the-table', element: 'cook', tags: ['heal', 'defence'], sign: 'craft', cost: { focus: 25 }, cooldown: turns(4), fatigue: 0.1, steps: [{ do: 'heal', amount: { base: 40, abilityPower: 0.4 } }, { do: 'clearDelayed', share: 0.8, heals: 0.25 }, { do: 'burstStatus', status: 'any', factor: 1.8 }] },
];
export const bursts: readonly AbilityDef[] = ([
  ['vibora', [hit('venom', 7, 0, { hits: 2, builds: 2 })]],
  ['diesel', [hit('fire', 2.8, 5, { hits: 2, builds: 2 }), { do: 'rest', element: 'all', share: 0.5 }]],
  ['swimmer', [hit('water', 0, 12, { to: 'all', builds: 2 }), { do: 'gain', resource: 'breath', amount: 100 }]],
  ['smith', [hit('impact', 14, 0, { breaks: 12 })]],
  ['sleeper', [hit('dream', 0, 10, { builds: 3 }), { do: 'heal', amount: { abilityPower: 2 } }]],
  ['cook', [hit('spice', 0, 9, { builds: 2 }), { do: 'burstStatus', status: 'any', factor: 2 }, { do: 'heal', amount: { abilityPower: 1.2 } }]],
] as [ElementId, PlayerStep[]][]).map(([element, steps]) => ({ id: `burst-${element}`, element, tags: ['heavy'], cost: {}, cooldown: 0, fatigue: 0, steps }));
