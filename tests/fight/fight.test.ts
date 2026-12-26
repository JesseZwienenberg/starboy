import { describe, expect, it } from 'vitest';
import type {
  AbilityDef, AttackDef, BotStyle, Command, Effect, FightEvent, FightInput, FightLoadout, FightRule, FoeDef, OpponentDef, PlayerStep, RuleId,
} from '../../src/contracts/fight/index.ts';
import { DAMAGE_TYPES, LONGEST_VOLLEY, STATUS_IDS, TICKS_PER_TURN } from '../../src/contracts/fight/index.ts';
import { bosses, bursts, fightCatalog, fightEngine, play, trialBuilds } from '../../src/fight/index.ts';
import { answer } from '../../src/fight/worker/perform.ts';

const careful: BotStyle = { answers: true, chains: true, ahead: true };
const turns = (count: number): number => count * TICKS_PER_TURN;
const tennis = bosses[0]!;
const known = (id: string): AbilityDef => fightCatalog.abilities.find((one) => one.id === id)!;
const trial = trialBuilds[0]!.loadout;

const ability = (id: string, steps: readonly PlayerStep[], more: Partial<AbilityDef> = {}): AbilityDef =>
  ({ id, element: 'smith', tags: ['strike'], cost: {}, cooldown: turns(1), fatigue: 0, steps, ...more });
/** Four elements, with own abilities in the first place. */
function loadout(first: readonly PlayerStep[] = [], effects: readonly Effect[] = [], more: Partial<AbilityDef> = {}): FightLoadout {
  return {
    row: ['smith', 'cook', 'sleeper', 'swimmer'],
    abilities: [
      [ability('test', first, more), known('hammer')], [known('pepper'), known('broth')], [known('lullaby'), known('nap')], [known('wave'), known('dive')],
    ],
    effects: effects.map((effect, i) => ({ source: { from: 'big', id: `test-${i}` }, effect, strength: 1 })),
  };
}
const foe: FoeDef = { id: 'body', hp: 1e6, armor: 0, resist: {}, balance: 1e6, brokenFor: turns(1) };
const hitting: AttackDef = {
  id: 'blow', weight: 'major', hits: [{ at: 0, type: 'impact', damage: 200 }], answers: { evade: true, guard: true }, motion: 'swing',
};
function opponent(attack: Partial<AttackDef> | undefined, rules: readonly FightRule[] = [], foes: readonly FoeDef[] = [foe]): OpponentDef {
  return {
    id: 'test', kind: 'ordinary', foes, attacks: [{ ...hitting, ...attack }],
    phases: [{ from: 1, script: attack ? ['blow'] : [] }], rules, timeLimit: turns(75),
  };
}
/** Plays this many turns, with a move for some of them, counted from 1. The others are for rest. */
function run(input: FightInput, count: number, moves: Record<number, Command> = {}) {
  const fight = fightEngine.start(input);
  const events: FightEvent[] = [];
  for (let tick = 0; tick < turns(count) && !fight.state.result; tick++) {
    events.push(...fight.step(fight.state.turn.choosing ? [moves[fight.state.turn.number] ?? []].flat() : []));
  }
  return { fight, events, state: fight.state, of: <T extends FightEvent['type']>(type: T) => events.filter((event): event is Extract<FightEvent, { type: T }> => event.type === type) };
}
const slot = (place: 0 | 1 | 2 | 3, which: 0 | 1 = 0): Command => ({ do: 'ability', slot: { place, which } });
const idle = opponent(undefined);

describe('the data', () => {
  it('is JSON-safe and complete', () => {
    const data = { ...fightCatalog, bosses, bursts, trialBuilds };
    expect(JSON.parse(JSON.stringify(data))).toEqual(data);
    for (const { id, link, burst } of fightCatalog.elements) {
      expect(fightCatalog.abilities.filter((one) => one.element === id && one.known), id).toHaveLength(2);
      expect(fightCatalog.links.some((one) => one.id === link), id).toBe(true);
      expect(bursts.some((one) => one.id === burst), id).toBe(true);
    }
    expect(fightCatalog.reactions).toHaveLength(STATUS_IDS.length * (STATUS_IDS.length - 1) / 2);
  });

  it('fits every attack in one turn, and plans only what exists', () => {
    for (const boss of bosses) {
      for (const one of boss.attacks) for (const { at } of one.hits) expect(at, one.id).toBeLessThanOrEqual(LONGEST_VOLLEY);
      for (const id of boss.phases.flatMap(({ script }) => script)) expect(boss.attacks.some((one) => one.id === id), id).toBe(true);
    }
  });
  it('counts everything that lasts in whole turns', () => {
    for (const { id, cooldown, steps } of [...fightCatalog.abilities, ...bursts]) {
      expect(cooldown % TICKS_PER_TURN, id).toBe(0);
      for (const step of steps) if ('ticks' in step) expect(step.ticks % TICKS_PER_TURN, id).toBe(0);
    }
    for (const { id, ticks } of fightCatalog.statuses) expect(ticks % TICKS_PER_TURN, id).toBe(0);
  });
});

describe('a turn', () => {
  it('is a move, one basic attack, and one attack of the boss, in that order', () => {
    const { events, state } = run({ loadout: loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }]), opponent: opponent({}) }, 1, { 1: slot(0) });
    const shown = events.filter(({ type }) => ['turn', 'windup', 'used', 'damage', 'hurt'].includes(type)).map((event) => (event.type === 'damage' ? event.ability : event.type));
    expect(shown).toEqual(['turn', 'windup', 'used', 'test', 'basic', 'hurt']);
    expect(state.turn).toEqual({ number: 2, choosing: true });
  });
  it('shows what comes while the player chooses, and the same for later turns', () => {
    const fight = fightEngine.start({ loadout: trial, opponent: tennis });
    const plan = fight.state.coming.map(({ attack }) => attack);
    expect(fight.state.coming.map(({ planned, lands }) => [planned, lands])).toEqual([[false, 20], [true, 60], [true, 100], [true, 140]]);
    const { of } = run({ loadout: trial, opponent: tennis }, 3, { 2: { do: 'dodge' } });
    expect(of('windup').map(({ attack }) => attack)).toEqual(plan.slice(0, 3));
  });
  it('takes one move, and none in between', () => {
    const fight = fightEngine.start({ loadout: trial, opponent: tennis });
    fight.step([slot(0), slot(1)]);
    for (let i = 0; i < 10; i++) fight.step([slot(1)]);
    expect(fight.commands).toEqual([{ tick: 0, command: slot(0) }]);
  });
  it('does not begin with a move that is not possible', () => {
    const fight = fightEngine.start({ loadout: loadout([], [], { cost: { focus: 50 } }), opponent: idle });
    expect(fight.step([slot(0)])).toEqual([{ type: 'refused', slot: { place: 0, which: 0 }, why: 'focus' }]);
    expect(fight.step([{ do: 'burst' }])).toEqual([]);
    expect(fight.state).toMatchObject({ tick: 0, turn: { number: 1, choosing: true } });
    expect(fight.commands).toEqual([]);
  });
  it('without a move gives the same rest as asking for it', () => {
    const own = { loadout: trial, opponent: tennis };
    const moves = { 1: slot(0), 2: slot(1) };
    expect(run(own, 5, { ...moves, 3: { do: 'rest' } }).events).toEqual(run(own, 5, moves).events);
    expect(run(own, 3, moves).of('rested')[0]!.breath).toBeGreaterThan(5);
  });
});

describe('the same commands', () => {
  it('give the same fight, state and report', () => {
    for (const { loadout: own } of trialBuilds) {
      const input = { loadout: own, opponent: tennis };
      const { fight, result } = play(input, careful);
      const again = fightEngine.replay(input, fight.commands);
      expect(again.state).toEqual(fight.state);
      expect(fightEngine.report(input, fight.commands).result).toEqual(result);
    }
  });

  it('never change a state that was handed out', () => {
    const fight = fightEngine.start({ loadout: trial, opponent: tennis });
    fight.step([slot(0)]);
    const before = JSON.stringify(fight.state); const { state } = fight;
    for (let i = 0; i < 50; i++) fight.step();
    expect(JSON.stringify(state)).toBe(before);
    expect(fight.state).not.toBe(state);
  });
});

describe('answers', () => {
  const armored = loadout();
  it('a dodge takes the whole attack, every hit of it', () => {
    const volley = { hits: [0, 5, 10].map((at) => ({ at, type: 'impact' as const, damage: 200 })) };
    expect(run({ loadout: armored, opponent: opponent(volley) }, 1).of('hurt')).toHaveLength(3);
    const dodged = run({ loadout: armored, opponent: opponent(volley) }, 1, { 1: { do: 'dodge' } });
    expect(dodged.of('answered')).toHaveLength(3);
    expect(dodged.of('answered')[0]).toMatchObject({ how: 'evaded', stopped: 200 });
    expect(dodged.of('hurt')).toHaveLength(0);
    expect(dodged.state.dodges).toBe(1);
    expect(run({ loadout: armored, opponent: opponent(volley) }, 2, { 1: { do: 'dodge' } }).of('hurt')).toHaveLength(3);
  });

  it('a dodge does nothing against what cannot be dodged', () => {
    const { of } = run({ loadout: armored, opponent: opponent({ answers: { evade: false, guard: true } }) }, 1, { 1: { do: 'dodge' } });
    expect(of('hurt')).toHaveLength(1);
  });

  it('a guard stops its share and hits back once', () => {
    const guard = loadout([{ do: 'guard', share: 0.8, ticks: turns(1), riposte: [{ do: 'damage', type: 'impact', amount: { base: 500 } }] }]);
    const { of } = run({ loadout: guard, opponent: opponent({}) }, 1, { 1: slot(0) });
    expect(of('answered')[0]).toMatchObject({ how: 'guarded' });
    expect(of('hurt')[0]!.stopped.guard).toBeCloseTo(160);
    expect(of('damage').filter((one) => one.ability === 'test')).toHaveLength(1);
  });

  it('an interrupt needs enough strength', () => {
    const stops = (needed: 2 | 3) => run({ loadout: loadout([{ do: 'interrupt', strength: 2 }]), opponent: opponent({ answers: { evade: false, guard: false, interrupt: needed } }) }, 1, { 1: slot(0) });
    expect(stops(2).of('hurt')).toHaveLength(0);
    expect(stops(3).of('hurt')).toHaveLength(1);
  });

  it('out of balance he loses the attack that was next, and lies open for the turn after it', () => {
    const soft: FoeDef = { ...foe, balance: 10 };
    const push = loadout([{ do: 'damage', type: 'impact', amount: { base: 1 }, breaks: 5 }]);
    const { of, fight } = run({ loadout: push, opponent: opponent({}, [], [soft]) }, 1, { 1: slot(0) });
    expect(of('broken')).toHaveLength(1);
    expect(of('hurt')).toHaveLength(0);
    expect(fight.state.foes[0]!.brokenFor).toBe(turns(1));
    expect(fight.state.coming[0]).toMatchObject({ planned: false });
  });

  it('what he takes while he stands ready comes back, but not from the basic attack', () => {
    const ready = opponent({ hits: [], answers: { evade: false, guard: false } }, [{ rule: 'returnsWhileReady', params: { attack: 'blow', ticks: turns(1), share: 0.5 } }]);
    const own = loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }]);
    const quiet = run({ loadout: own, opponent: ready }, 1);
    expect(quiet.state.foes[0]).toMatchObject({ stored: 0, readyFor: turns(1) });
    expect(run({ loadout: own, opponent: ready }, 2).state.foes[0]!.stored).toBe(0);
    expect(run({ loadout: own, opponent: ready }, 2, { 2: slot(0) }).state.foes[0]!.stored).toBeCloseTo(50);
    // Before he stands ready it is still safe.
    expect(run({ loadout: own, opponent: ready }, 1, { 1: slot(0) }).state.foes[0]!.stored).toBe(0);
  });
});

describe('the layers', () => {
  const stat = (id: 'armor' | 'maxShield' | 'delay' | 'resist:fire', value: number): Effect => ({ kind: 'stat', stat: id, op: 'add', value });
  const once = (effects: Effect[], attack: Partial<AttackDef> = {}) => run({ loadout: loadout([], effects), opponent: opponent(attack) }, 1).of('hurt')[0]!;
  const fire = { hits: [{ at: 0, type: 'fire' as const, damage: 200 }] };

  it('armor stops impact and not fire, resistance the other way round', () => {
    expect(once([stat('armor', 200)]).stopped.armor).toBeGreaterThan(80);
    expect(once([stat('armor', 200)], fire).stopped.armor).toBeUndefined();
    expect(once([stat('resist:fire', 0.5)], fire).stopped.resist).toBeCloseTo(100);
  });
  it('armor is better against small hits', () => {
    const small = once([stat('armor', 200)], { hits: [{ at: 0, type: 'impact', damage: 50 }] }).stopped.armor! / 50;
    expect(small).toBeGreaterThan(once([stat('armor', 200)]).stopped.armor! / 200);
  });
  it('shield holds before life, unless the attack goes straight through', () => {
    expect(once([stat('maxShield', 500)]).hp).toBe(0);
    expect(once([stat('maxShield', 500)], { ignores: ['shield'] }).hp).toBeGreaterThan(100);
  });
  it('delayed damage still arrives, unless it is cleared', () => {
    const delayed = loadout([{ do: 'clearDelayed', share: 1 }], [stat('delay', 0.5)]);
    const after = (moves = {}) => run({ loadout: delayed, opponent: opponent({}) }, 2, moves).state;
    expect(run({ loadout: delayed, opponent: opponent({}) }, 1).state.delayed).toBeGreaterThan(30);
    expect(after({ 2: slot(0) }).hp).toBeGreaterThan(after().hp);
  });
});

describe('the chain', () => {
  it('lights the next place, passes something on and gives a burst after three full ones', () => {
    const own = loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }], [{ kind: 'stat', stat: 'breathRegen', op: 'add', value: 20 }]);
    const moves = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, slot(i % 4 as 0 | 1 | 2 | 3)]));
    const { state, of } = run({ loadout: own, opponent: idle }, 12, moves);
    expect(of('chainFull')).toHaveLength(3);
    expect(state.burst).toBe(1);
    expect(of('used').map(({ linked }) => linked).slice(0, 4)).toEqual([false, true, true, true]);
  });

  it('waits through three turns of dodging or resting, and not longer', () => {
    const own = { loadout: loadout(), opponent: idle };
    const linked = (turn: number) => run(own, turn, { 1: slot(0), 2: { do: 'dodge' }, [turn]: slot(1) }).of('used').at(-1)!.linked;
    expect(linked(4)).toBe(true);
    expect(linked(5)).toBe(false);
    expect(run(own, 4, { 1: slot(0) }).of('chainLost')).toHaveLength(1);
  });

  it('makes an ability cheaper or stronger, and shows the price', () => {
    const { state } = run({ loadout: { ...loadout(), row: ['swimmer', 'cook', 'sleeper', 'smith'], abilities: [[known('wave'), known('dive')], [known('pepper'), known('broth')], [known('lullaby'), known('nap')], [known('hammer'), known('anvil-guard')]] }, opponent: idle }, 1, { 1: slot(0) });
    expect(state.chain.next).toBe(1);
    expect(state.elements[1]!.slots[0].cost.breath).toBeCloseTo(3.6);
    expect(state.elements[2]!.slots[0].cost.breath).toBeCloseTo(18);
  });
});

describe('using abilities', () => {
  it('makes it wait whole turns', () => {
    const own = { loadout: loadout([], [], { cooldown: turns(3) }), opponent: idle };
    const wait = (count: number) => run(own, count, { 1: slot(0) }).state.elements[0]!.slots[0].wait;
    expect([1, 2, 3].map(wait)).toEqual([turns(2), turns(1), 0]);
  });

  it('two statuses react, and use each other up', () => {
    const own = loadout([{ do: 'status', status: 'burning', buildUp: 1e4 }, { do: 'status', status: 'soaked', buildUp: 1e4 }]);
    const { of, state } = run({ loadout: own, opponent: idle }, 1, { 1: slot(0) });
    expect(of('reaction')).toMatchObject([{ reaction: 'steam' }]);
    expect(state.foes[0]!.statuses).toEqual([]);
  });

  it('the critical meter has no chance in it', () => {
    const own = loadout([], [{ kind: 'stat', stat: 'critChance', op: 'add', value: 0.15 }]);
    const hits = run({ loadout: own, opponent: idle }, 12).of('damage').filter((one) => one.ability === 'basic').map(({ crit }) => crit);
    expect(hits.slice(0, 10)).toEqual([false, false, false, false, true, false, false, false, true, false]);
  });
});

describe('every rule', () => {
  // These only do something in a fight with figures: see figures.test.ts.
  type WithFigures = 'countsAs' | 'oneFigure' | 'pokerFace' | 'restGives';
  const rules: { [R in Exclude<RuleId, WithFigures>]: Extract<Effect, { kind: 'rule'; rule: R }>['params'] } = {
    onlyShield: { share: 1 }, noShield: { share: 0.01 }, allByHand: { extraTicks: 10 }, armorAgainst: { type: 'venom', share: 0.8 }, critKeeps: { share: 0.4 },
    chainBackwards: {}, chainSkips: { times: 1 }, linkReaches: { element: 'vibora', share: 0.8 }, reactionKeeps: { share: 0.5 }, statusStacks: { status: 'poisoned', extra: 4 },
    layerHolds: { layer: 'shield' }, lastStand: { ticks: turns(1) }, burstCharge: { chains: 1 }, onePool: {}, borrowForce: { share: 1, max: 500 },
    statusStays: { status: 'poisoned', hurtsPlayer: 0.1 },
  };
  /** Weaker on purpose, so every rule gets its chance. */
  const own = (effects: Effect[]): FightLoadout => ({
    ...trial, effects: [...trial.effects.filter(({ effect }) => effect.kind !== 'rule'), ...effects.map((effect) => ({ source: { from: 'big' as const, id: 'test' }, effect, strength: 1 }))],
  });
  const passing: OpponentDef = { ...tennis, attacks: tennis.attacks.map((one) => (one.id === 'top-spin' ? { ...one, ignores: ['shield'] } : one)) };
  /** Softer blows leave time for a rule to show, but the last stand needs a real one. */
  const ending = (effects: Effect[], damage = 0.2) => JSON.stringify(play({ loadout: own([{ kind: 'stat', stat: 'maxShield', op: 'add', value: 200 }, { kind: 'stat', stat: 'statusPower', op: 'add', value: 4 }, ...effects]), opponent: { ...passing, rules: [...tennis.rules, { rule: 'bossDamage', params: { factor: damage } }] } }, { ...careful, answers: false }, true).events);

  it('of a star changes a fight', () => {
    const plain = ending([]);
    // Reactions use statuses up, so many stacks need a fight of their own.
    const { statusStacks, lastStand, ...others } = rules;
    expect(ending([{ kind: 'rule', rule: 'lastStand', params: lastStand }], 1)).not.toBe(ending([], 1));
    const stacks = (effects: Effect[]) => run({ loadout: loadout(Array.from({ length: 8 }, () => ({ do: 'status', status: 'poisoned', buildUp: 1e4 })), effects), opponent: idle }, 1, { 1: slot(0) }).state.foes[0]!.statuses[0]!.stacks;
    expect([stacks([]), stacks([{ kind: 'rule', rule: 'statusStacks', params: statusStacks }])]).toEqual([5, 8]);
    for (const [rule, params] of Object.entries(others)) expect(ending([{ kind: 'rule', rule, params } as Effect]), rule).not.toBe(plain);
  });

  it('of a boss changes a fight', () => {
    const two: OpponentDef = { ...tennis, foes: [{ ...tennis.foes[0]!, hp: 12000 }, { ...tennis.foes[0]!, id: 'second', hp: 12000 }] };
    const end = (rules: readonly FightRule[]) => JSON.stringify(play({ loadout: trialBuilds[1]!.loadout, opponent: { ...two, rules } }, careful, true).events);
    const list: FightRule[] = [
      { rule: 'returnsBigHits', params: { above: 0.01, share: 0.3 } }, { rule: 'returnsWhileReady', params: { attack: 'rally', ticks: turns(1), share: 0.3 } },
      { rule: 'linksOff', params: {} }, { rule: 'rowReversed', params: {} }, { rule: 'tiring', params: { factor: 2 } }, { rule: 'breathRegen', params: { factor: 0.3 } },
      { rule: 'hiddenUntilFocus', params: { amount: 40 } }, { rule: 'healing', params: { factor: 0.1 } }, { rule: 'regrowsArmor', params: { perSecond: 20 } },
      { rule: 'fallenAnger', params: { damage: 0.5, speed: 0.3 } }, { rule: 'fallenReturns', params: { ticks: 100 } }, { rule: 'weather', params: { ailment: 'chilled' } },
      { rule: 'damageDone', params: { factor: 0.8 } }, { rule: 'bossDamage', params: { factor: 1.3 } }, { rule: 'bossHp', params: { factor: 1.2 } },
      { rule: 'bossSpeed', params: { factor: 1.3 } }, { rule: 'timeLimit', params: { factor: 0.1 } }, { rule: 'elementOut', params: { element: 'cook' } },
      { rule: 'oneAbilityEach', params: {} }, { rule: 'startHp', params: { share: 0.5 } }, { rule: 'noDodge', params: {} },
    ];
    const plain = end([]);
    for (const one of list) expect(end([one]), one.rule).not.toBe(plain);
    const shielded = { ...trialBuilds[2]!.loadout };
    // Turns without a hit, or the shield never gets to come back.
    const calm: OpponentDef = { ...tennis, phases: [{ ...tennis.phases[0]!, script: ['top-spin', 'ready-stance', 'ready-stance', 'ready-stance'] }] };
    const withShield = (rules: readonly FightRule[]) => JSON.stringify(play({ loadout: shielded, opponent: { ...calm, rules } }, { ...careful, answers: false }, true).events);
    expect(withShield([{ rule: 'noShieldRecharge', params: {} }])).not.toBe(withShield([]));
  });

  it('of a hardening ends up in the fight', () => {
    const hard = fightEngine.withHardenings(tennis, ['left-handed', 'fifth-set']);
    expect(hard.rules.map(({ rule }) => rule)).toEqual(['returnsWhileReady', 'bossSpeed', 'rowReversed']);
  });
});

describe('the sheet', () => {
  it('adds first and increases once, whatever the order', () => {
    const effects: Effect[] = [
      { kind: 'stat', stat: 'power', op: 'increase', value: 0.5 }, { kind: 'stat', stat: 'power', op: 'add', value: 20 }, { kind: 'stat', stat: 'power', op: 'increase', value: 0.5 },
    ];
    expect(fightEngine.sheet(loadout([], effects)).power).toBe(240);
    expect(fightEngine.sheet(loadout([], [...effects].reverse())).power).toBe(240);
  });
  it('converts, and says only what changed', () => {
    const after = loadout([], [{ kind: 'stat', stat: 'armor', op: 'add', value: 70 }, { kind: 'convert', from: 'armor', to: 'power', share: 0.5, rate: 1 }]);
    expect(fightEngine.compare(loadout(), after)).toEqual([{ stat: 'power', before: 100, after: 150 }, { stat: 'armor', before: 30, after: 50 }]);
  });
});

describe('resolving a build', () => {
  it('uses only what is learned, twice at most per twist, and colours small stars', () => {
    const [element] = fightCatalog.elements;
    const unknown = fightCatalog.abilities.find((one) => one.element === element!.id && !one.known)!;
    const twist = (id: string) => ({ id, regions: ['padel'] as const, kind: 'twist' as const, ability: unknown.id, effects: [{ kind: 'ability', for: { ability: unknown.id }, strength: 0.1 }] satisfies Effect[] });
    const catalog = {
      ...fightCatalog,
      stars: [
        { id: 'small', regions: ['padel'] as const, kind: 'small' as const, effects: [{ kind: 'stat', stat: 'power', op: 'add', value: 10 }] satisfies Effect[] },
        { id: 'learn', regions: ['padel'] as const, kind: 'ability' as const, ability: unknown.id, effects: [] }, twist('t1'), twist('t2'), twist('t3'),
      ],
      sky: { stars: ['small', 'learn', 't1', 't2', 't3'].map((star) => ({ id: `at-${star}`, star, region: 'padel' as const, x: 0, y: 0 })), paths: [] },
    };
    const build = (stars: string[]) => ({
      stars: Object.fromEntries(stars.map((star) => [`at-${star}`, 'padel' as const])), row: ['vibora', 'smith', 'cook', 'sleeper'] as const,
      abilities: { vibora: [unknown.id, 'sting'] as const }, elementItems: {}, selfItems: {},
    });
    const none = { items: [], moments: [] };
    expect(fightEngine.resolve(build(['small']), catalog, none).abilities[0]!.map(({ id }) => id)).toEqual(['sting', 'smash-return']);
    const full = fightEngine.resolve(build(['small', 'learn', 't1', 't2', 't3']), catalog, none);
    expect(full.abilities[0]!.map(({ id }) => id)).toEqual([unknown.id, 'sting']);
    expect(full.effects.filter(({ source }) => source.from === 'twist')).toHaveLength(2);
    expect(fightEngine.sheet(full).power).toBe(115);
  });
});

describe('the proof against De Tennisser', () => {
  /** The same fight, a little harder or easier: one lucky order of moves is no proof. */
  const ways = [0.9, 1, 1.1].flatMap((damage) => [0.95, 1.05].map((hp): OpponentDef => ({
    ...tennis, rules: [...tennis.rules, { rule: 'bossDamage', params: { factor: damage } }, { rule: 'bossHp', params: { factor: hp } }],
  })));
  it('is won by thinking ahead, with every build, in fifteen to thirty turns', () => {
    for (const { id, loadout: own } of trialBuilds) {
      const results = ways.map((boss) => play({ loadout: own, opponent: boss }, careful).result);
      expect(results.filter(({ won }) => won).length, id).toBeGreaterThanOrEqual(5);
      const middle = results.map(({ ticks }) => ticks / TICKS_PER_TURN).sort((a, b) => a - b)[3]!;
      expect(middle, id).toBeGreaterThan(15);
      expect(middle, id).toBeLessThan(30);
    }
  });
  it('is never won without defending, nor by just pressing something', () => {
    for (const { id, loadout: own } of trialBuilds) for (const boss of ways) for (const chains of [true, false]) {
      expect(play({ loadout: own, opponent: boss }, { answers: false, chains, ahead: chains }).result.won, id).toBe(false);
    }
  });
});

describe('the report', () => {
  it('names a cause that is proven by playing again without it', () => {
    const input = { loadout: trial, opponent: tennis };
    const { fight, result } = play(input, { ...careful, answers: false });
    const { main, attacks, damage, line } = fightEngine.report(input, fight.commands);
    expect(result.won).toBe(false);
    expect(main.cause).toBe('attack');
    expect(main.without!.reached).toBeGreaterThan(result.reached);
    expect(attacks.some(({ couldAnswer }) => couldAnswer > 0)).toBe(true);
    expect(damage[0]!.amount).toBeGreaterThan(0);
    expect(line.length).toBeGreaterThan(5);
  });
  it('comes back from the worker, and mistakes too', () => {
    const input = { loadout: trial, opponent: tennis };
    expect(answer({ id: 1, job: { do: 'playMany', inputs: [input], style: careful } })).toMatchObject({ id: 1, ok: true });
    expect(answer({ id: 2, job: { do: 'report', input: { ...input, loadout: { ...trial, row: [] } }, commands: [] } })).toMatchObject({ id: 2, ok: false });
  });
});

it('uses every damage type somewhere', () => {
  expect(new Set(fightCatalog.elements.map(({ type }) => type))).toEqual(new Set(DAMAGE_TYPES));
});
