/**
 * Sketches of the bosses in docs/GEVECHT.md that do not exist yet, only for `rivals.ts`: rough numbers, never in the game.
 * Two of them lean on a trick, because the engine does not know their rule: De Open Zee is won by lasting (see `lasts`),
 * and the gates of De Poortwachter listen to the type of an element instead of to its place.
 */
import type { AttackDef, DamageType, FightLoadout, FoeDef, OpponentDef } from '../../src/contracts/fight/index.ts';
import { DAMAGE_TYPES } from '../../src/contracts/fight/index.ts';
import { elements } from '../../src/fight/data/elements.ts';
import { turns } from '../../src/fight/data/steps.ts';
import { deepBosses } from '../../src/fight/index.ts';

export interface Draft {
  id: string;
  opponent(loadout: FightLoadout): OpponentDef;
  /** Won by still standing after this many turns, not by beating him. */
  lasts?: number;
}
const attack = (id: string, weight: AttackDef['weight'], type: DamageType, damage: number, answers: AttackDef['answers'], more: Partial<AttackDef> = {}): AttackDef =>
  ({ id, weight, hits: damage > 0 ? [{ at: 0, type, damage }] : [], answers, motion: 'swing', ...more });
const both = { evade: true, guard: true };
const guardOnly = { evade: false, guard: true };
const evadeOnly = { evade: true, guard: false };
const none = { evade: false, guard: false };
const foe = (id: string, hp: number, armor: number, resist: FoeDef['resist'], balance: number, more: Partial<FoeDef> = {}): FoeDef =>
  ({ id, hp, armor, resist, balance, brokenFor: turns(1), ...more });
const boss = (id: string, more: Omit<OpponentDef, 'id' | 'kind' | 'timeLimit'> & { timeLimit?: number }): OpponentDef => ({ id, kind: 'boss', timeLimit: turns(40), ...more });

/** Nothing to dodge: he takes things away. Focus makes him visible, and whoever leans on one move loses it. */
const emptyPage = boss('empty-page', {
  foes: [foe('body', 11500, 10, { dream: 0.5, fire: -0.3 }, 120)],
  attacks: [
    attack('doubt', 'major', 'dream', 170, none, { ignores: ['shield'], onLand: [{ do: 'drain', resource: 'focus', amount: 20 }] }),
    attack('strike-out', 'major', 'dream', 110, { ...none, interrupt: 2 }, { ignores: ['shield'], always: [{ do: 'lock', which: 'lastUsed', ticks: turns(4) }] }),
    attack('paper-cuts', 'minor', 'dream', 130, none, { onLand: [{ do: 'ailment', ailment: 'bleeding', ticks: turns(2) }] }),
    attack('crumple', 'deadly', 'dream', 600, evadeOnly, { ignores: ['shield'], gathers: 1, opening: { ticks: turns(1), bonus: 0.25 } }),
  ],
  phases: [
    { from: 1, script: ['doubt', 'paper-cuts', 'strike-out', 'doubt', 'crumple'], forks: [{ at: 1, when: { sees: 'focusAbove', amount: 50 }, instead: 'strike-out' }] },
    { from: 0.5, script: ['strike-out', 'doubt', 'strike-out', 'crumple'], rules: [{ rule: 'hiddenUntilFocus', params: { amount: 330 } }] },
  ],
  rules: [{ rule: 'hiddenUntilFocus', params: { amount: 60 } }, { rule: 'growsStronger', params: { perTurn: 0.05 } }, { rule: 'wearsDown', params: { perTurn: 0.06 } }],
});

/** Eight small lives, each with a blow of its own. What is too much for one head is lost. */
const HEADS: readonly [DamageType, DamageType, AttackDef['answers']][] = [
  ['spice', 'dream', none], ['fire', 'water', evadeOnly], ['water', 'fire', guardOnly], ['venom', 'spice', both],
  ['impact', 'venom', guardOnly], ['dream', 'impact', none], ['fire', 'water', evadeOnly], ['water', 'fire', guardOnly],
];
const eightHeaded = boss('eight-headed', {
  foes: HEADS.map(([type, weak], i) => foe(`head-${i + 1}`, 2900, 40, { [type]: 0.7, [weak]: -0.3 }, 45, { script: [`bite-${i + 1}`] })),
  attacks: HEADS.map(([type, , answers], i) => attack(`bite-${i + 1}`, 'major', type, answers === none ? 130 : 300, answers)),
  phases: [{ from: 1, script: [] }],
  rules: [{ rule: 'fallenAnger', params: { damage: 0.12, speed: 0 } }, { rule: 'growsStronger', params: { perTurn: 0.03 } }, { rule: 'wearsDown', params: { perTurn: 0.05 } }],
});

/** He cannot be beaten, only lasted. A wave falls away when he loses his balance. */
const openSea = boss('open-sea', {
  foes: [foe('body', 10_000_000, 80, { water: 0.8 }, 110)],
  attacks: [
    attack('swell', 'minor', 'water', 240, none), attack('undertow', 'major', 'water', 230, none, { onLand: [{ do: 'drain', resource: 'breath', amount: 25 }] }),
    attack('cold', 'major', 'water', 210, none, { onLand: [{ do: 'ailment', ailment: 'chilled', ticks: turns(2) }] }),
    attack('breaker', 'deadly', 'water', 900, both, { gathers: 1 }),
  ],
  phases: [{ from: 1, script: ['swell', 'undertow', 'swell', 'cold', 'breaker'], forks: [{ at: 1, when: { sees: 'sign', sign: 'breathe' }, instead: 'swell' }] }],
  rules: [{ rule: 'growsStronger', params: { perTurn: 0.1 } }, { rule: 'wearsDown', params: { perTurn: 0.06 } }],
});

/** One gate for every place in the row, and each opens to its own element only. */
const typeOf = (id: string): DamageType => elements.find((one) => one.id === id)!.type;
const gatekeeper = (loadout: FightLoadout): OpponentDef => boss('gatekeeper', {
  foes: loadout.row.map((element, i) => foe(`gate-${i + 1}`, [2500, 3000, 3500, 4000][i]!, 20,
    Object.fromEntries(DAMAGE_TYPES.map((type) => [type, type === typeOf(element) ? 0 : 0.9])), 90)),
  attacks: [
    attack('toll', 'minor', 'dream', 130, none, { onLand: [{ do: 'drain', resource: 'breath', amount: 15 }] }), attack('bar', 'major', 'spice', 300, evadeOnly), attack('lantern', 'major', 'fire', 330, evadeOnly),
    attack('halt', 'major', 'dream', 90, { ...none, interrupt: 2 }, { always: [{ do: 'lock', which: 'nextInChain', ticks: turns(2) }] }),
  ],
  phases: [{ from: 1, script: ['toll', 'bar', 'halt', 'lantern'] }, { from: 0.5, script: ['bar', 'toll', 'lantern', 'halt'] }],
  rules: [{ rule: 'growsStronger', params: { perTurn: 0.07 } }, { rule: 'wearsDown', params: { perTurn: 0.08 } }],
});

/** Hardly hurts, but there are fourteen turns and he spends them. */
const fullDiary = boss('full-diary', {
  timeLimit: turns(14),
  foes: [foe('body', 20500, 30, { spice: 0.2 }, 110)],
  attacks: [
    attack('meeting', 'major', 'dream', 70, { ...none, interrupt: 1 }, { always: [{ do: 'lock', which: 'longestUnused', ticks: turns(3) }] }),
    attack('double-booked', 'major', 'impact', 90, { ...none, interrupt: 2 }, { always: [{ do: 'tire', element: 'all', share: 0.2 }] }),
    attack('quick-question', 'minor', 'impact', 80, none, { onLand: [{ do: 'drain', resource: 'breath', amount: 20 }] }),
    attack('deadline', 'deadly', 'fire', 520, both, { gathers: 1, opening: { ticks: turns(1), bonus: 0.4 } }),
  ],
  phases: [{ from: 1, script: ['quick-question', 'meeting', 'double-booked', 'deadline', 'meeting'] }],
  rules: [],
});

export const drafts: readonly Draft[] = [
  ...deepBosses.map((one): Draft => ({ id: one.id, opponent: () => one })),
  { id: 'empty-page', opponent: () => emptyPage }, { id: 'eight-headed', opponent: () => eightHeaded },
  { id: 'open-sea', opponent: () => openSea, lasts: 20 }, { id: 'gatekeeper', opponent: gatekeeper }, { id: 'full-diary', opponent: () => fullDiary },
];
