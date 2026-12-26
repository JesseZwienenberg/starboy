import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type {
  AttemptInput, AttemptLog, Build, Catalog, ChallengeDef, Effect, ItemDef, Loadout, Orders, PartId, Phase, RuleId, TraitId,
} from '../../src/contracts/index.ts';
import { REGION_IDS } from '../../src/contracts/index.ts';
import { bigStars, bosses, canBeWon, duoStars, engine, smallKinds, TUNING, whyWorse } from '../../src/engine/index.ts';
import { createRng } from '../../src/engine/rng.ts';
import { createSearch } from '../../src/engine/search.ts';
import { answer } from '../../src/engine/worker/perform.ts';
import { bigStarTexts, duoStarTexts, hardeningTexts, smallKindTexts } from '../../src/content/stars.ts';
import { kitsDigest } from '../../tools/gate/kits.ts';
import { outcomes, testCatalog } from './outcomes.ts';

const loadout = (parts: PartId[], effects: Effect[] = [], orders: Orders = []): Loadout => ({
  parts, orders,
  effects: effects.map((effect, i) => ({ source: { from: 'big', id: `test-${i}` }, effect, strength: 1 })),
});
const challenge = (demands: Phase['demand'][], more: Partial<ChallengeDef> = {}): ChallengeDef =>
  ({ id: 'test', kind: 'ordinary', scale: 1, traits: [], phases: demands.map((demand) => ({ ticks: 8, demand })), ...more });
const heavy = challenge([[4, 4, 4, 4], [4, 4, 4, 4], [4, 4, 4, 4]]);
const firedIn = (log: AttemptLog): Set<RuleId> =>
  new Set(log.ticks.flatMap((tick) => tick.events.flatMap((event) => (event.type === 'ruleFired' ? [event.rule] : []))));

describe('outcomes', () => {
  it('stay the same as long as the version of the rules does', () => {
    const file = join(import.meta.dirname, 'fixed-outcomes.json');
    const now = { rulesVersion: engine.rulesVersion, ...outcomes() };
    if (process.env.UPDATE_OUTCOMES) writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
    // Changed on purpose? Raise RULES_VERSION once the game is live, and run with UPDATE_OUTCOMES=1.
    expect(now).toEqual(JSON.parse(readFileSync(file, 'utf8')));
  });

  it('are the same with and without a log', () => {
    for (const boss of bosses) {
      const input = { loadout: loadout(['vibora', 'smith', 'diesel', 'swimmer']), challenge: boss };
      expect(engine.runWithLog(input).result).toEqual(engine.run(input));
    }
  });
});

describe('the motor', () => {
  it('makes the order of the parts matter', () => {
    const one = engine.run({ loadout: loadout(['smith', 'diesel', 'swimmer', 'vibora']), challenge: heavy });
    const other = engine.run({ loadout: loadout(['vibora', 'swimmer', 'diesel', 'smith']), challenge: heavy });
    expect(one).not.toEqual(other);
  });

  it('never keeps more stock than fits, or fatigue outside 0 to 1', () => {
    for (const boss of bosses) {
      const log = engine.runWithLog({ loadout: loadout(['cook', 'smith', 'diesel', 'swimmer']), challenge: { ...boss, scale: 2 } });
      for (const tick of log.ticks) {
        tick.stock.forEach((have, f) => expect(have).toBeLessThanOrEqual(log.stockCap[f]! + 1e-9));
        for (const part of tick.parts) { expect(part.fatigue).toBeGreaterThanOrEqual(0); expect(part.fatigue).toBeLessThanOrEqual(1); }
        expect(tick.reserve).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('stops when Reserve is gone and says how far it came', () => {
    const { result, ticks } = engine.runWithLog({ loadout: loadout(['sleeper']), challenge: challenge([[9, 9, 9, 9], [9, 9, 9, 9]]) });
    expect(result).toMatchObject({ won: false, reserveLeft: 0, lastPhase: 0 });
    expect(result.reached).toBe((ticks.length - 1) / 16);
    expect(ticks.at(-1)!.reserve).toBe(0);
  });

  it('lets an order rest a part, and only the first that holds counts', () => {
    const log = engine.runWithLog({
      loadout: loadout(['smith', 'diesel'], [], [
        { when: { if: 'firstPhase' }, then: { do: 'rest', part: 'smith' } },
        { when: { if: 'firstPhase' }, then: { do: 'rest', part: 'diesel' } },
      ]),
      challenge: challenge([[1, 1, 0, 0], [1, 1, 0, 0]]),
    });
    expect(log.ticks[0]!.parts.map((part) => part.state)).toEqual(['ordered', 'working']);
    expect(log.ticks[0]!.events).toContainEqual({ type: 'orderStarted', order: 0 });
  });

  it('uses only as many parts as the challenge allows', () => {
    const log = engine.runWithLog({ loadout: loadout(['smith', 'diesel', 'cook', 'swimmer']), challenge: { ...heavy, partCount: 2 } });
    expect(log.ticks[0]!.parts.map((part) => part.part)).toEqual(['smith', 'diesel']);
  });
});

describe('the data', () => {
  it('has six big stars per region, a duo star on every border and at least fifteen kinds', () => {
    for (const region of REGION_IDS) expect(bigStars.filter((star) => star.region === region)).toHaveLength(6);
    const borders = REGION_IDS.map((region, i) => [region, REGION_IDS[(i + 1) % 6]!].sort().join());
    expect(duoStars.map((star) => [...star.regions].sort().join()).sort()).toEqual(borders.sort());
    expect(smallKinds.length).toBeGreaterThanOrEqual(15);
    const ids = [...bigStars, ...duoStars, ...smallKinds].map((one) => one.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has a text for every id, and no text without one', () => {
    const ids = (list: readonly { id: string }[]) => list.map((one) => one.id).sort();
    expect(Object.keys(bigStarTexts).sort()).toEqual(ids(bigStars));
    expect(Object.keys(duoStarTexts).sort()).toEqual(ids(duoStars));
    expect(Object.keys(smallKindTexts).sort()).toEqual(ids(smallKinds));
    expect(Object.keys(hardeningTexts).sort()).toEqual(ids(bosses.flatMap((boss) => boss.hardenings)));
  });

  it('is the data the gate was measured with', () => {
    // Changed a number, a rule or an item? Run `npm run gate` and commit docs/POORT.md with it.
    const read = (path: string) => readFileSync(join(import.meta.dirname, path), 'utf8');
    const { digest } = JSON.parse(read('fixed-outcomes.json')) as { digest: string };
    expect(read('../../docs/POORT.md')).toContain(`\`${digest}\``);
    expect(read('../../docs/POORT.md')).toContain(`\`${kitsDigest()}\``);
  });

  it('gives every big and duo star something to do', () => {
    const inputs = bosses.flatMap((boss) => [0.2, 0.6, 0.85, 1.1].flatMap((share) => [
      ['vibora', 'diesel', 'smith', 'swimmer'], ['cook', 'sleeper', 'vibora', 'smith'],
      ['diesel', 'cook', 'swimmer', 'sleeper'], ['smith', 'vibora', 'sleeper', 'cook'],
    ].map((row) => ({ row: row as PartId[], challenge: { ...boss, scale: boss.scale * share } }))));
    for (const star of [...bigStars, ...duoStars]) {
      const changes = inputs.some(({ row, challenge: boss }) =>
        JSON.stringify(engine.run({ loadout: loadout(row, [...star.effects]), challenge: boss }))
        !== JSON.stringify(engine.run({ loadout: loadout(row), challenge: boss })));
      expect(changes, star.id).toBe(true);
    }
  });

  it('makes every hardening harder than the boss itself', () => {
    const rows: PartId[][] = [['vibora', 'diesel', 'smith', 'swimmer'], ['cook', 'smith', 'vibora', 'sleeper'], ['sleeper', 'swimmer', 'diesel', 'cook']];
    const orders: Orders = [{ when: { if: 'reserveBelow', share: 0.6 }, then: { do: 'allOut' } }];
    const total = (challenge: ChallengeDef): number => rows.reduce((sum, row) => {
      const result = engine.run({ loadout: loadout(row, [], orders), challenge: { ...challenge, scale: challenge.scale * 0.45 } });
      return sum + result.reached + result.reserveLeft;
    }, 0);
    for (const boss of bosses) for (const { id } of boss.hardenings) {
      expect(total(engine.withHardenings(boss, [id])), id).toBeLessThan(total(boss));
    }
  });
});

describe('single rules', () => {
  it('breakfast makes the first phase free', () => {
    const log = engine.runWithLog({ loadout: loadout(['smith'], [{ kind: 'rule', rule: 'bigBreakfast', params: { phases: 1 } }]), challenge: heavy });
    expect(log.ticks[0]!.demand).toEqual([0, 0, 0, 0]);
    expect(log.ticks[8]!.demand).toEqual([4, 4, 4, 4]);
    expect(firedIn(log)).toContain('bigBreakfast');
  });

  it('under water asks everything as Breath for three ticks', () => {
    const log = engine.runWithLog({ loadout: loadout(['swimmer'], [{ kind: 'rule', rule: 'underWater', params: { ticks: 3 } }]), challenge: heavy });
    expect(log.ticks[2]!.demand).toEqual([0, 0, 16, 0]);
    expect(log.ticks[3]!.demand).toEqual([4, 4, 4, 4]);
  });

  it('every third shortage off the fence is free', () => {
    const { ticks } = engine.runWithLog({
      loadout: loadout(['sleeper'], [{ kind: 'rule', rule: 'offTheFence', params: { every: 3 } }]),
      challenge: challenge([[0, 9, 0, 0]], { traits: [{ trait: 'emptyStart', params: {} }] }),
    });
    expect(ticks[1]!.reserve).toBeLessThan(ticks[0]!.reserve);
    expect(ticks[2]!.reserve).toBe(ticks[1]!.reserve);
  });

  it('dreaming three turns gives Rest to the others on the third', () => {
    const { ticks } = engine.runWithLog({
      loadout: loadout(['sleeper', 'smith'], [{ kind: 'rule', rule: 'dreamCharge', params: { part: 'sleeper', idleTurns: 3, rest: 9, burst: 3 } }]),
      challenge: challenge([[6, 0, 0, 0]]),
    });
    expect(ticks.slice(0, 4).map((tick) => tick.parts[0]!.state)).toEqual(['idle', 'idle', 'idle', 'working']);
    expect(ticks[2]!.parts[0]!.rest).toBe(9);
  });

  it('knows every building block of a challenge', () => {
    const traits: { [T in TraitId]: Extract<ChallengeDef['traits'][number], { trait: T }>['params'] } = {
      shortageHurts: { factor: 2 }, shortageBuilds: { growth: 0.5 }, returnsOverflow: { share: 0.9, max: 6 }, linksOff: {},
      rowReversed: {}, tiring: { factor: 2 }, poorRest: { factor: 0.1 }, fatigueStays: {}, emptyStart: {},
      frozenUntil: { force: 'focus', amount: 60, output: 0.1 }, stockSize: { factor: 0.4 }, stockLeaks: { share: 0.4 },
      reserveSize: { factor: 0.5 }, demandScale: { factor: 1.3 }, demandGrows: { perPhase: 0.3 }, partOut: { part: 'smith' },
      ordersLimited: { count: 0 },
    };
    const row = loadout(['smith', 'diesel', 'swimmer', 'sleeper'], [], [
      { when: { if: 'firstPhase' }, then: { do: 'allOut' } }, { when: { if: 'partTired' }, then: { do: 'save' } },
    ]);
    const mixed = challenge([[4, 0, 0, 1], [0, 4, 1, 0], [5, 3, 3, 2]], { scale: 1.8 });
    const plain = JSON.stringify(engine.run({ loadout: row, challenge: mixed }));
    for (const [trait, params] of Object.entries(traits)) {
      const changed = { ...mixed, traits: [{ trait, params } as ChallengeDef['traits'][number]] };
      expect(JSON.stringify(engine.run({ loadout: row, challenge: changed })), trait).not.toBe(plain);
    }
  });
});

describe('resolving a build', () => {
  const item: ItemDef = {
    id: 'towel', slot: 'part',
    levels: [1, 2, 3, 4, 5].map((n) => [{ kind: 'stat', stat: 'output', op: 'percent', value: n / 10 }]) as unknown as ItemDef['levels'],
    choices: { 3: [[], [{ kind: 'stat', stat: 'recovery', op: 'percent', value: 0.2 }]], 5: [[], []] },
  };
  const catalog: Catalog = { ...testCatalog, items: [item] };
  const build: Build = {
    stars: { 'at-steady-pace-1': 'running', 'at-steady-pace-2': 'white', 'at-steady-pace-3': 'plain', 'at-diesel': 'running', gone: 'plain' },
    parts: ['diesel', 'smith', 'cook', 'vibora'], orders: [], partItems: { diesel: 'towel' },
  };

  it('makes a coloured point stronger in its own region, a white one everywhere, and big stars never', () => {
    const { effects } = engine.resolveBuild(build, catalog, { items: [], moments: [] });
    const strength = (id: string) => effects.find(({ source }) => 'star' in source && source.star === id)?.strength;
    expect([1, 2, 3].map((n) => strength(`at-steady-pace-${n}`))).toEqual([1.5, 1.25, 1]);
    expect(effects.find(({ source }) => source.from === 'big')?.strength).toBe(1);
  });

  it('does not care in which order stars were lit', () => {
    const turned = { ...build, stars: Object.fromEntries(Object.entries(build.stars).reverse()) };
    const none = { items: [], moments: [] };
    expect(engine.resolveBuild(turned, catalog, none)).toEqual(engine.resolveBuild(build, catalog, none));
  });

  it('lets an item work on its carrier, with its level and choice', () => {
    const { effects } = engine.resolveBuild(build, catalog, { items: [{ item: 'towel', level: 3, choices: { 3: 1 } }], moments: [] });
    const own = effects.filter(({ source }) => source.from === 'item').map(({ effect }) => effect);
    expect(own).toEqual([
      { kind: 'stat', stat: 'output', op: 'percent', value: 0.3, part: 'diesel' },
      { kind: 'stat', stat: 'recovery', op: 'percent', value: 0.2, part: 'diesel' },
    ]);
  });
});

describe('explaining', () => {
  it('blames an order that does harm', () => {
    const input = {
      loadout: loadout(['smith', 'sleeper'], [], [{ when: { if: 'phaseWants', force: 'strength' }, then: { do: 'rest', part: 'smith' } }]),
      challenge: challenge([[5, 0, 0, 0], [5, 0, 0, 0], [5, 0, 0, 0]], { scale: 1.5 }),
    };
    const { main } = engine.explain(input);
    expect(main).toMatchObject({ force: 'strength', why: { cause: 'order', order: 0 } });
    expect(main.without.reached).toBeGreaterThan(engine.run(input).reached);
  });

  it('blames a tired part', () => {
    const input = { loadout: loadout(['smith', 'swimmer']), challenge: challenge([1, 2, 3, 4, 5, 6].map(() => [5, 0, 0, 0] as const)) };
    expect(engine.explain(input).main.why).toMatchObject({ cause: 'partTired', part: 'smith' });
  });

  it('always has a lesson, and sees what changed', () => {
    const before = { loadout: loadout(['smith', 'diesel', 'swimmer', 'vibora']), challenge: heavy };
    const after = { loadout: loadout(['diesel', 'smith', 'swimmer', 'vibora']), challenge: heavy };
    expect(engine.explain(after).lesson.lesson).toBe('question');
    expect(engine.explain(after, { input: before, best: 0 }).lesson.lesson).toBe('record');
    expect(engine.explain(after, { input: before, best: 1 }).lesson).toMatchObject({ lesson: 'comparison', change: { changed: 'order-of-parts' } });
    expect(engine.explain(after, { input: after, best: 1 }).lesson.lesson).toBe('question');
  });
});

describe('advice', () => {
  const rng = createRng(5);
  const search = createSearch(testCatalog);
  const attempts = Array.from({ length: 400 }, (_, i) => ({ loadout: search.toLoadout(search.randomBuild(rng, 45)), challenge: bosses[i % bosses.length]! }));
  const score = (input: AttemptInput) => { const { won, reached, reserveLeft } = engine.run(input); return won ? 1 + reserveLeft : reached; };

  it('about a full stock is only given when it works in this attempt', () => {
    let advised = 0;
    let silent = 0;
    for (const input of attempts) {
      const { main, others } = engine.explain(input);
      for (const { why } of [main, ...others]) {
        if (why.cause !== 'stockFull') continue;
        if (!why.helps.includes('room')) { silent++; continue; }
        advised++;
        const room = { source: { from: 'heart' as const }, strength: 1, effect: { kind: 'stat' as const, stat: 'stockCap' as const, op: 'percent' as const, value: 0.2 } };
        expect(score({ ...input, loadout: { ...input.loadout, effects: [...input.loadout.effects, room] } })).toBeGreaterThan(score(input));
      }
    }
    expect(advised).toBeGreaterThan(0);
    expect(silent).toBeGreaterThan(0);
  });

  it('points at the row only when a trade gets further, to someone who is stuck', () => {
    let pointed = 0;
    for (const input of attempts.slice(0, 120)) {
      const { lesson } = engine.explain(input, { input: { ...input, loadout: { ...input.loadout, orders: [] } }, best: 1 });
      if (lesson.lesson !== 'angle' || lesson.angle !== 'order') continue;
      pointed++;
      const { parts } = input.loadout;
      const trades = parts.flatMap((_, a) => parts.slice(a + 1).map((_, b) => parts.map((one, i) => (i === a ? parts[a + 1 + b]! : i === a + 1 + b ? parts[a]! : one))));
      expect(Math.max(...trades.map((row) => score({ ...input, loadout: { ...input.loadout, parts: row } })))).toBeGreaterThan(score(input));
    }
    expect(pointed).toBeGreaterThan(0);
  });

  it('says why something is worse, and nothing when it is the same', () => {
    const input = { loadout: loadout(['smith', 'vibora', 'diesel', 'swimmer']), challenge: bosses[1]! };
    const tired = { ...input, loadout: { ...input.loadout, effects: [{ source: { from: 'heart' as const }, strength: 1, effect: { kind: 'stat' as const, stat: 'fatigueGain' as const, op: 'percent' as const, value: 1, part: 'diesel' as const } }] } };
    expect(whyWorse(engine.runWithLog(input), engine.runWithLog(input))).toBeUndefined();
    expect(whyWorse(engine.runWithLog(input), engine.runWithLog(tired))).toEqual({ worse: 'tires', part: 'diesel' });
  });
});

describe('the worker', () => {
  const means = { catalog: testCatalog, points: 40, owned: { items: [], moments: [] } };

  it('knows what can be won, and gives the same answer each time', () => {
    const easy = challenge([[1, 1, 1, 1]]);
    const impossible = challenge([[99, 99, 99, 99], [99, 99, 99, 99]]);
    expect(canBeWon(easy, means, 50)).toBe(true);
    expect(canBeWon(impossible, means, 50)).toBe(false);
    const tennis = { ...bosses[0]!, scale: bosses[0]!.scale * 0.9 };
    expect(canBeWon(tennis, means, 100)).toBe(canBeWon(tennis, means, 100));
  });

  it('answers every question, also when something is wrong', () => {
    const input = { loadout: loadout(['smith']), challenge: heavy };
    expect(answer({ id: 1, job: { do: 'runMany', inputs: [input] } })).toEqual({ id: 1, ok: true, value: [engine.run(input)] });
    expect(answer({ id: 2, job: { do: 'explain', input: { ...input, loadout: loadout(['nobody' as PartId]) } } })).toMatchObject({ id: 2, ok: false });
  });

  it('has a full stock of numbers to work with', () => {
    expect(TUNING.freshEnough).toBeLessThan(TUNING.exhausted);
  });
});
