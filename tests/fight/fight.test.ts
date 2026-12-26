import { describe, expect, it } from 'vitest';
import type {
  AbilityDef, AttackDef, BotStyle, Command, Effect, FightEvent, FightInput, FightLoadout, FightRule, FoeDef, OpponentDef, PlayerStep, RuleId,
} from '../../src/contracts/fight/index.ts';
import { DAMAGE_TYPES, SHORTEST_WARNING, STATUS_IDS } from '../../src/contracts/fight/index.ts';
import { bosses, bursts, fightCatalog, fightEngine, play, trialBuilds } from '../../src/fight/index.ts';
import { answer } from '../../src/fight/worker/perform.ts';

const careful: BotStyle = { reaction: 6, answers: true, chains: true };
const tennis = bosses[0]!;
const known = (id: string): AbilityDef => fightCatalog.abilities.find((one) => one.id === id)!;
const trial = trialBuilds[0]!.loadout;

const ability = (id: string, steps: readonly PlayerStep[], more: Partial<AbilityDef> = {}): AbilityDef =>
  ({ id, element: 'smith', tags: ['strike'], cost: {}, cooldown: 30, fatigue: 0, steps, ...more });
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
const foe: FoeDef = { id: 'body', hp: 1e6, armor: 0, resist: {}, balance: 1e6, brokenFor: 40 };
const hitting: AttackDef = {
  id: 'blow', weight: 'major', windup: 30, recovery: 10, hits: [{ at: 0, type: 'impact', damage: 200 }], answers: { evade: true, guard: true }, motion: 'swing',
};
function opponent(attack: Partial<AttackDef> | undefined, rules: readonly FightRule[] = [], foes: readonly FoeDef[] = [foe]): OpponentDef {
  return {
    id: 'test', kind: 'ordinary', foes, attacks: [{ ...hitting, ...attack }],
    phases: [{ from: 1, script: ['blow'], between: attack ? 10 : 100000 }], rules, timeLimit: 3000,
  };
}
/** Steps through a fight, with commands at some ticks. */
function run(input: FightInput, ticks: number, commands: Record<number, Command> = {}) {
  const fight = fightEngine.start(input);
  const events: FightEvent[] = [];
  for (let tick = 0; tick < ticks && !fight.state.result; tick++) events.push(...fight.step([commands[tick] ?? []].flat()));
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

  it('announces everything that asks for an answer, and plans only what exists', () => {
    for (const boss of bosses) {
      for (const one of boss.attacks) if (one.weight !== 'minor') expect(one.windup, one.id).toBeGreaterThanOrEqual(SHORTEST_WARNING);
      for (const id of boss.phases.flatMap(({ script }) => script)) expect(boss.attacks.some((one) => one.id === id), id).toBe(true);
    }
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
  it('a dodge in time takes the whole hit', () => {
    const windup = run({ loadout: armored, opponent: opponent({}) }, 200).of('windup')[0]!;
    expect(windup.lands).toBe(30);
    const hurt = run({ loadout: armored, opponent: opponent({}) }, 56);
    expect(hurt.of('hurt')).toHaveLength(1);
    const dodged = run({ loadout: armored, opponent: opponent({}) }, 56, { 45: { do: 'dodge' } });
    expect(dodged.of('answered')[0]).toMatchObject({ how: 'evaded', stopped: 200 });
    expect(dodged.of('hurt')).toHaveLength(0);
    expect(dodged.state.dodges).toBe(1);
  });

  it('a dodge does nothing against what cannot be dodged', () => {
    const { of } = run({ loadout: armored, opponent: opponent({ answers: { evade: false, guard: true } }) }, 56, { 45: { do: 'dodge' } });
    expect(of('hurt')).toHaveLength(1);
  });

  it('a guard stops its share and hits back once', () => {
    const guard = loadout([{ do: 'guard', share: 0.8, ticks: 28, riposte: [{ do: 'damage', type: 'impact', amount: { base: 500 } }] }]);
    const { of } = run({ loadout: guard, opponent: opponent({}) }, 56, { 40: slot(0) });
    expect(of('answered')[0]).toMatchObject({ how: 'guarded' });
    expect(of('hurt')[0]!.stopped.guard).toBeCloseTo(160);
    expect(of('damage').filter((one) => one.ability === 'test')).toHaveLength(1);
  });

  it('an interrupt needs enough strength', () => {
    const stops = (needed: 2 | 3) => run({ loadout: loadout([{ do: 'interrupt', strength: 2 }]), opponent: opponent({ answers: { evade: false, guard: false, interrupt: needed } }) }, 56, { 35: slot(0) });
    expect(stops(2).of('hurt')).toHaveLength(0);
    expect(stops(3).of('hurt')).toHaveLength(1);
  });

  it('what he takes while he stands ready comes back, but not from the basic attack', () => {
    const ready = opponent({ hits: [], answers: { evade: false, guard: false } }, [{ rule: 'returnsWhileReady', params: { attack: 'blow', ticks: 40, share: 0.5 } }]);
    const quiet = run({ loadout: loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }]), opponent: ready }, 70);
    expect(quiet.state.foes[0]).toMatchObject({ stored: 0 });
    expect(quiet.state.foes[0]!.readyFor).toBeGreaterThan(0);
    const eager = run({ loadout: loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }]), opponent: ready }, 70, { 60: slot(0) });
    expect(eager.state.foes[0]!.stored).toBeCloseTo(50);
  });
});

describe('the layers', () => {
  const stat = (id: 'armor' | 'maxShield' | 'delay' | 'resist:fire', value: number): Effect => ({ kind: 'stat', stat: id, op: 'add', value });
  const once = (effects: Effect[], attack: Partial<AttackDef> = {}) => run({ loadout: loadout([], effects), opponent: opponent(attack) }, 56).of('hurt')[0]!;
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
    const after = (commands = {}) => run({ loadout: delayed, opponent: opponent({ recovery: 2000 }) }, 400, commands).fight.state;
    expect(after({ 57: slot(0) }).hp).toBeGreaterThanOrEqual(after().hp);
    expect(run({ loadout: delayed, opponent: opponent({}) }, 56).state.delayed).toBeGreaterThan(50);
  });
});

describe('the chain', () => {
  it('lights the next place, passes something on and gives a burst after three full ones', () => {
    const own = loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }]);
    const round = (from: number): Record<number, Command> => Object.fromEntries([0, 1, 2, 3].map((place) => [from + place * 12, slot(place as 0 | 1 | 2 | 3)]));
    const { events, state, of } = run({ loadout: own, opponent: idle }, 330, { ...round(1), ...round(121), ...round(241) });
    expect(of('chainFull')).toHaveLength(3);
    expect(state.burst).toBe(1);
    expect(of('used').map(({ linked }) => linked).slice(0, 4)).toEqual([false, true, true, true]);
    expect(events.some((event) => event.type === 'chainLost')).toBe(true);
  });

  it('makes an ability cheaper or stronger, and shows the price', () => {
    const { state } = run({ loadout: { ...loadout(), row: ['swimmer', 'cook', 'sleeper', 'smith'], abilities: [[known('wave'), known('dive')], [known('pepper'), known('broth')], [known('lullaby'), known('nap')], [known('hammer'), known('anvil-guard')]] }, opponent: idle }, 2, { 0: slot(0) });
    expect(state.chain.next).toBe(1);
    expect(state.elements[1]!.slots[0].cost.breath).toBeCloseTo(3);
    expect(state.elements[2]!.slots[0].cost.breath).toBeCloseTo(16);
  });
});

describe('using abilities', () => {
  it('lets one command wait until it can happen', () => {
    const own = loadout([{ do: 'damage', type: 'impact', amount: { base: 100 } }]);
    const { of, state } = run({ loadout: own, opponent: idle }, 40, { 1: slot(0), 5: slot(0) });
    expect(of('used')).toHaveLength(2);
    expect(state.waiting).toBeUndefined();
    expect(run({ loadout: own, opponent: idle }, 10, { 1: slot(0), 5: slot(0) }).state.waiting).toEqual(slot(0));
  });

  it('refuses what cannot happen soon', () => {
    const { of } = run({ loadout: loadout([], [], { cost: { focus: 50 } }), opponent: idle }, 5, { 1: slot(0) });
    expect(of('refused')).toEqual([{ type: 'refused', slot: { place: 0, which: 0 }, why: 'focus' }]);
  });

  it('two statuses react, and use each other up', () => {
    const own = loadout([{ do: 'status', status: 'burning', buildUp: 1e4 }, { do: 'status', status: 'soaked', buildUp: 1e4 }]);
    const { of, state } = run({ loadout: own, opponent: idle }, 5, { 1: slot(0) });
    expect(of('reaction')).toMatchObject([{ reaction: 'steam' }]);
    expect(state.foes[0]!.statuses).toEqual([]);
  });

  it('the critical meter has no chance in it', () => {
    const own = loadout([], [{ kind: 'stat', stat: 'critChance', op: 'add', value: 0.15 }]);
    const hits = run({ loadout: own, opponent: idle }, 200).of('damage').filter((one) => one.ability === 'basic').map(({ crit }) => crit);
    expect(hits.slice(0, 10)).toEqual([false, false, false, false, true, false, false, false, true, false]);
  });
});

describe('every rule', () => {
  const rules: { [R in RuleId]: Extract<Effect, { kind: 'rule'; rule: R }>['params'] } = {
    onlyShield: { share: 1 }, noShield: { share: 0.01 }, allByHand: { extraTicks: 10 }, armorAgainst: { type: 'venom', share: 0.8 }, critKeeps: { share: 0.4 },
    chainBackwards: {}, chainSkips: { times: 1 }, linkReaches: { element: 'vibora', share: 0.8 }, reactionKeeps: { share: 0.5 }, statusStacks: { status: 'poisoned', extra: 4 },
    layerHolds: { layer: 'shield' }, lastStand: { ticks: 30 }, burstCharge: { chains: 1 }, onePool: {}, borrowForce: { share: 1, max: 500 },
  };
  /** Weaker on purpose, so every rule gets its chance. */
  const own = (effects: Effect[]): FightLoadout => ({
    ...trial, effects: [...trial.effects.filter(({ effect }) => effect.kind !== 'rule'), ...effects.map((effect) => ({ source: { from: 'big' as const, id: 'test' }, effect, strength: 1 }))],
  });
  const passing: OpponentDef = { ...tennis, attacks: tennis.attacks.map((one) => (one.id === 'top-spin' ? { ...one, ignores: ['shield'] } : one)) };
  const ending = (effects: Effect[]) => JSON.stringify(play({ loadout: own([{ kind: 'stat', stat: 'maxShield', op: 'add', value: 200 }, { kind: 'stat', stat: 'statusPower', op: 'add', value: 4 }, ...effects]), opponent: passing }, { ...careful, answers: false }, true).events);

  it('of a star changes a fight', () => {
    const plain = ending([]);
    // Reactions use statuses up, so many stacks need a fight of their own.
    const { statusStacks, ...others } = rules;
    const stacks = (effects: Effect[]) => run({ loadout: loadout(Array.from({ length: 8 }, () => ({ do: 'status', status: 'poisoned', buildUp: 1e4 })), effects), opponent: idle }, 5, { 1: slot(0) }).state.foes[0]!.statuses[0]!.stacks;
    expect([stacks([]), stacks([{ kind: 'rule', rule: 'statusStacks', params: statusStacks }])]).toEqual([5, 8]);
    for (const [rule, params] of Object.entries(others)) expect(ending([{ kind: 'rule', rule, params } as Effect]), rule).not.toBe(plain);
  });

  it('of a boss changes a fight', () => {
    const two: OpponentDef = { ...tennis, foes: [{ ...tennis.foes[0]!, hp: 12000 }, { ...tennis.foes[0]!, id: 'second', hp: 12000 }] };
    const end = (rules: readonly FightRule[]) => JSON.stringify(play({ loadout: trialBuilds[1]!.loadout, opponent: { ...two, rules } }, careful, true).events);
    const list: FightRule[] = [
      { rule: 'returnsBigHits', params: { above: 0.01, share: 0.3 } }, { rule: 'returnsWhileReady', params: { attack: 'rally', ticks: 30, share: 0.3 } },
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
// Time between the hits, or the shield never gets to come back.
    const calm: OpponentDef = { ...tennis, phases: [{ ...tennis.phases[0]!, between: 80, script: ['top-spin'] }] };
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
  const ways = [2, 4, 6, 8, 10, 14];
  it('is won by paying attention, with every build, and within five minutes', () => {
    for (const { id, loadout: own } of trialBuilds) {
      const results = ways.map((reaction) => play({ loadout: own, opponent: tennis }, { ...careful, reaction }).result);
      expect(results.filter(({ won }) => won).length, id).toBeGreaterThanOrEqual(5);
      for (const { ticks } of results) expect(ticks).toBeLessThanOrEqual(3000);
    }
  });
  it('is never won without answering', () => {
    for (const { id, loadout: own } of trialBuilds) for (const reaction of ways) {
      expect(play({ loadout: own, opponent: tennis }, { ...careful, reaction, answers: false }).result.won, id).toBe(false);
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
