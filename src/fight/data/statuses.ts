import type { PlayerStep, ReactionDef, StatusDef, StatusId } from '../../contracts/fight/index.ts';
import { hit, turns } from './steps.ts';

export const statuses: readonly StatusDef[] = [
  { id: 'cracked', type: 'impact', threshold: 900, ticks: turns(4), maxStacks: 3, perStack: { softens: 0.22 } },
  { id: 'burning', type: 'fire', threshold: 800, ticks: turns(3), maxStacks: 3, perStack: { damage: 0.3 } },
  { id: 'soaked', type: 'water', threshold: 850, ticks: turns(3), maxStacks: 2, perStack: { slows: 0.12 } },
  { id: 'poisoned', type: 'venom', threshold: 750, ticks: turns(4), maxStacks: 5, perStack: { damage: 0.15 } },
  { id: 'drowsy', type: 'dream', threshold: 850, ticks: turns(3), maxStacks: 3, perStack: { weakens: 0.08 } },
  { id: 'seasoned', type: 'spice', threshold: 700, ticks: turns(4), maxStacks: 3, perStack: { enriches: 0.3 } },
];
const react = (id: string, a: StatusId, b: StatusId, ...steps: PlayerStep[]): ReactionDef => ({ id, of: [a, b], steps });
/** Fifteen pairs: every combination of elements has something to look for. */
export const reactions: readonly ReactionDef[] = [
  react('steam', 'burning', 'soaked', hit('water', 0, 1.9, { to: 'all' }), { do: 'shield', amount: { abilityPower: 0.8 } }),
  react('flash', 'burning', 'poisoned', hit('fire', 1.9, 1.9)),
  react('forge', 'burning', 'cracked', hit('impact', 3.2, 0, { breaks: 5 })),
  react('fever-dream', 'burning', 'drowsy', hit('dream', 0, 2.6), { do: 'gain', resource: 'focus', amount: 15 }),
  react('flambe', 'burning', 'seasoned', hit('fire', 0, 3.5)),
  react('undertow', 'soaked', 'poisoned', hit('venom', 1.3, 1.6), { do: 'gain', resource: 'breath', amount: 15 }),
  react('frost-crack', 'soaked', 'cracked', hit('impact', 2.6, 1, { breaks: 3 })),
  react('deep-sleep', 'soaked', 'drowsy', { do: 'interrupt', strength: 3 }, hit('dream', 0, 1.6)),
  react('stock', 'soaked', 'seasoned', { do: 'heal', amount: { abilityPower: 0.6 } }, hit('water', 0, 1.3)),
  react('open-wound', 'cracked', 'poisoned', hit('venom', 3.5, 0)),
  react('knock-out', 'cracked', 'drowsy', hit('impact', 1.9, 1, { breaks: 6 })),
  react('tenderised', 'cracked', 'seasoned', hit('impact', 2.9, 0.6)),
  react('nightmare', 'poisoned', 'drowsy', hit('dream', 1.3, 1.9)),
  react('marinade', 'poisoned', 'seasoned', hit('venom', 1.6, 1.6)),
  react('midnight-snack', 'drowsy', 'seasoned', { do: 'heal', amount: { abilityPower: 0.7 } }, { do: 'rest', element: 'all', share: 0.1 }),
];
