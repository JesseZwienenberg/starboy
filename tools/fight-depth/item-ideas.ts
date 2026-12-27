/**
 * Items of docs/GEVECHT.md that do not exist yet, written in the contract to show that they fit, for `item-worth.ts`.
 * The numbers are a first guess. What still needs a rule of its own is not here.
 */
import type { Effect, ElementId, PlayerStep, SelfSlot, StatId, When } from '../../src/contracts/fight/index.ts';
import { turns } from '../../src/fight/data/steps.ts';

export interface ItemIdea { id: string; slot: SelfSlot | ElementId; effects: readonly Effect[] }
const idea = (id: string, slot: ItemIdea['slot'], ...effects: Effect[]): ItemIdea => ({ id, slot, effects });
const add = (stat: StatId, value: number, when?: When): Effect => ({ kind: 'stat', stat, op: 'add', value, ...(when ? { when } : {}) });
const more = (stat: StatId, value: number, when?: When): Effect => ({ kind: 'stat', stat, op: 'increase', value, ...(when ? { when } : {}) });
const stronger = (strength: number, when?: When): Effect => ({ kind: 'ability', for: {}, strength, ...(when ? { when } : {}) });
const nextFree = (id: string): PlayerStep => ({ do: 'buff', id, ticks: turns(3), uses: 1, effects: [{ kind: 'ability', for: {}, cost: -1 }] });

export const itemIdeas: readonly ItemIdea[] = [
  // Bag: the heart of a build, always with a price.
  idea('blank-sheet', 'bag', add('startFocus', 100), more('focusGain', -0.75), { kind: 'trigger', moment: { on: 'figure' }, steps: [{ do: 'gain', resource: 'focus', amount: 110 }] }),
  idea('bike-bag', 'bag', add('maxBreath', 120), more('breathRegen', -1), { kind: 'rule', rule: 'restGives', params: { factor: 2.6 } }),
  idea('folding-table', 'bag', more('statusDuration', -0.4), { kind: 'trigger', moment: { on: 'reaction' }, steps: [{ do: 'relight' }, { do: 'heal', amount: { abilityPower: 0.6 } }] }),
  idea('toll-coin', 'bag', more('maxBreath', -0.4), { kind: 'ability', for: {}, paysWithHp: true, strength: 0.35 }),
  idea('menu', 'bag', more('attackSpeed', -0.5), { kind: 'trigger', moment: { on: 'reaction' }, steps: [{ do: 'status', status: 'seasoned', buildUp: 1100 }] }),
  // Wrist: the rhythm of a fight.
  idea('left-glove', 'wrist', add('linkPower', 1.2, { place: 'first' }), more('linkPower', -1, { place: 'middle' }), more('linkPower', -1, { place: 'last' })),
  idea('fifth-ball', 'wrist', { kind: 'trigger', moment: { on: 'everyTicks', ticks: turns(5) }, steps: [{ do: 'relight' }, nextFree('fifth-ball')] }),
  idea('wet-towel', 'wrist', { kind: 'ability', for: {}, fatigue: 0.6 }, stronger(0.9, { tiredAbove: 0.5 })),
  idea('last-ice-cube', 'wrist', stronger(0.45, { tiredBelow: 0.05 }), stronger(-0.2, { tiredAbove: 0.05 })),
  idea('eighth-tooth', 'wrist', { kind: 'trigger', moment: { on: 'hit' }, every: 8, steps: [{ do: 'damage', type: 'impact', amount: { power: 7 }, breaks: 4 }] }),
  idea('torn-page', 'wrist', add('haste', -0.2), { kind: 'trigger', moment: { on: 'fightStart' }, steps: [{ do: 'buff', id: 'torn-page', ticks: turns(6), effects: [{ kind: 'ability', for: {}, cooldown: -0.7, cost: -0.4 }] }] }),
  // Pocket: an answer to one mean trick.
  idea('earplugs', 'pocket', { kind: 'trigger', moment: { on: 'interrupted' }, steps: [nextFree('earplugs'), { do: 'relight' }, { do: 'shield', amount: { abilityPower: 1 } }] }),
  idea('last-banana', 'pocket', { kind: 'trigger', moment: { on: 'hpBelow', share: 0.35 }, timesPerFight: 1, steps: [{ do: 'gain', resource: 'breath', amount: 200 }, { do: 'gain', resource: 'focus', amount: 60 }, { do: 'rest', element: 'all', share: 1 }] }),
  idea('creased-ticket', 'pocket', add('delay', 0.3), { kind: 'trigger', moment: { on: 'used', filter: { sign: 'breathe' } }, steps: [{ do: 'clearDelayed', share: 0.7 }] }),
  idea('wind-jacket', 'pocket', add('dodgeCharges', -1), { kind: 'trigger', moment: { on: 'hurt' }, wait: turns(1) / 2, steps: [{ do: 'shield', amount: { base: 90 } }] }),
  idea('good-shoes', 'pocket', stronger(0.45, { hpAbove: 0.8 }), stronger(-0.15, { hpBelow: 0.8 })),
  idea('borrowed-pen', 'pocket', stronger(0.4, { focusAbove: 60 })),
  idea('grandmas-scarf', 'pocket', { kind: 'trigger', moment: { on: 'used', filter: { sign: 'breathe' } }, steps: [{ do: 'weaken', share: 0.5 }] }),
  // One per element: it matters where he stands.
  idea('sweatband', 'vibora', { kind: 'ability', for: { element: 'vibora' }, also: [{ do: 'status', status: 'poisoned', buildUp: 600 }], when: { place: 'first' } }),
  idea('race-number', 'diesel', more('attackSpeed', 0.9, { with: 'diesel' }), { kind: 'ability', for: { element: 'diesel' }, cost: 0.4 }),
  idea('swim-cap', 'swimmer', { kind: 'ability', for: { element: 'swimmer' }, becomes: 'fire', strength: 0.35, when: { after: 'diesel' } }),
  idea('chalk', 'smith', { kind: 'ability', for: { element: 'smith' }, strength: 0.9, cooldown: 0.5, when: { place: 'last' } }),
  idea('cold-side', 'sleeper', { kind: 'rule', rule: 'countsAs', params: { moves: 'sleeper', as: 'breathe' } }),
  idea('wooden-spoon', 'cook', { kind: 'ability', for: { element: 'cook' }, also: [{ do: 'status', status: 'cracked', buildUp: 600 }], when: { after: 'smith' } }),
];
