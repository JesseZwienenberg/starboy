import type { PlayerStep, ReactionDef, StatusDef, StatusId } from '../../contracts/fight/index.ts';
import { hit } from './steps.ts';

export const statuses: readonly StatusDef[] = [
  { id: 'cracked', type: 'impact', threshold: 1260, ticks: 120, maxStacks: 3, perStack: { softens: 0.22 } },
  { id: 'burning', type: 'fire', threshold: 900, ticks: 80, maxStacks: 3, perStack: { damage: 0.22 } },
  { id: 'soaked', type: 'water', threshold: 960, ticks: 100, maxStacks: 2, perStack: { slows: 0.1 } },
  { id: 'poisoned', type: 'venom', threshold: 780, ticks: 120, maxStacks: 5, perStack: { damage: 0.1 } },
  { id: 'drowsy', type: 'dream', threshold: 960, ticks: 90, maxStacks: 3, perStack: { weakens: 0.08 } },
  { id: 'seasoned', type: 'spice', threshold: 660, ticks: 120, maxStacks: 3, perStack: { enriches: 0.3 } },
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
  react('stock', 'soaked', 'seasoned', { do: 'heal', amount: { abilityPower: 0.15 } }, hit('water', 0, 0.8)),
  react('open-wound', 'cracked', 'poisoned', hit('venom', 2.2, 0)),
  react('knock-out', 'cracked', 'drowsy', hit('impact', 1.2, 0.6, { breaks: 6 })),
  react('tenderised', 'cracked', 'seasoned', hit('impact', 1.8, 0.4)),
  react('nightmare', 'poisoned', 'drowsy', hit('dream', 0.8, 1.2)),
  react('marinade', 'poisoned', 'seasoned', hit('venom', 1, 1)),
  react('midnight-snack', 'drowsy', 'seasoned', { do: 'heal', amount: { abilityPower: 0.175 } }, { do: 'rest', element: 'all', share: 0.1 }),
];
