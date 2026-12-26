import { describe, expect, it } from 'vitest';
import type { Cause, EarnedReward, LinkId, Order, Trait } from '../contracts/index.ts';
import { PART_IDS } from '../contracts/index.ts';
import { bigStars, bosses, duoStars, engine, parts, smallKinds } from '../engine/index.ts';
import { dailyTemplates } from '../game/daily.ts';
import { discoveries, ITEM_OF_CHALLENGE, ITEM_OF_HARDENING } from '../game/index.ts';
import { createGraph, generateSky, visibleSky } from '../sky/map/index.ts';
import { items, opening, ordinary, starters, texts } from './index.ts';

const sky = visibleSky(generateSky({ smallKinds, bigStars, duoStars, bosses: bosses.map((boss) => boss.id) }), []);
const catalog = { parts, sky, smallKinds, bigStars, duoStars, items };
const ids = (list: readonly { id: string }[]): string[] => list.map((one) => one.id).sort();
/** Every mean rule in the game, with its real numbers. */
const rules: readonly Trait[] = [...ordinary, ...bosses, ...bosses.flatMap((boss) => boss.hardenings), ...dailyTemplates].flatMap(({ traits }) => traits);
const keys = (record: object): string[] => Object.keys(record).sort();

describe('the texts', () => {
  it('has one for every id and none without', () => {
    expect(keys(texts.items)).toEqual(ids(items));
    expect(keys(texts.discoveries)).toEqual(ids(discoveries));
    expect(keys(texts.starterBuilds)).toEqual(ids(starters));
    expect(keys(texts.challenges)).toEqual(ids([opening.challenge, ...ordinary, ...bosses, ...dailyTemplates]));
  });

  it('says every line in one or two short sentences, without numbers in the way', () => {
    const lines = [texts.items, texts.discoveries, texts.challenges, texts.bigStars, texts.duoStars, texts.smallKinds, texts.hardenings, rules.map(texts.rule),
      texts.terms, texts.parts, texts.links].flatMap((group) => Object.values(group)).map(({ line }) => line);
    for (const line of lines) {
      expect(line, line).toMatch(/^[A-ZÉ].*[.?]$/);
      expect(line.length, line).toBeLessThanOrEqual(130);
      expect(line, line).not.toMatch(/\d/);
    }
  });

  it('names the real cause in one sentence', () => {
    expect(texts.finding({
      phase: 4, force: 'tempo', why: { cause: 'partTired', part: 'diesel', fatigue: 0.88 },
      without: { won: true, reached: 1, reserveLeft: 0.1, lastPhase: 7 },
    })).toBe('In fase 5 kwam je Tempo tekort, omdat de Diesel op 88% vermoeidheid zat.');
  });

  it('says what a rule really does, and when', () => {
    expect(texts.rule({ trait: 'stockSize', params: { factor: 0.5 } }).line).toBe('Er past minder in je voorraad.');
    expect(texts.rule({ trait: 'stockSize', params: { factor: 2 } }).line).toBe('Er past meer in je voorraad.');
    expect(texts.rule({ trait: 'linksOff', params: {}, from: 0.7 }).line).toBe('Tegen het eind geven je onderdelen niets aan elkaar door.');
    const meanings = new Map<string, Set<string>>();
    for (const one of rules) {
      const { name } = texts.rule(one);
      meanings.set(name, (meanings.get(name) ?? new Set()).add(one.trait));
    }
    for (const [name, traits] of meanings) expect(traits.size, name).toBe(1);
  });

  it('explains a full stock without a riddle', () => {
    expect(texts.finding({
      phase: 3, force: 'strength', why: { cause: 'stockFull', lostInPhase: 0, helps: ['calmer', 'room'] }, without: { won: false, reached: 0.6, reserveLeft: 0, lastPhase: 4 },
    })).toBe('In fase 4 miste je de Kracht die in fase 1 verloren ging, omdat je voorraad vol was: in fase 1 mag het rustiger, en meer ruimte helpt ook.');
  });

  it('reads an order as an ordinary sentence', () => {
    const say = (when: Order['when'], then: Order['then']): string => texts.order({ when, then });
    expect(say({ if: 'reserveBelow', share: 0.4 }, { do: 'allOut' })).toBe('Als je Reserve onder 40% zit, geef dan alles.');
    expect(say({ if: 'partTired', part: 'smith' }, { do: 'rest', part: 'smith' })).toBe('Als de Smid moe is, laat hem dan rusten.');
    expect(say({ if: 'partTired', part: 'smith' }, { do: 'rest', part: 'cook' })).toBe('Als de Smid moe is, laat de Kok dan rusten.');
    expect(say({ if: 'phaseWants', force: 'breath' }, { do: 'deliver', force: 'breath' })).toBe('Als een fase vooral Adem vraagt, lever dan vooral Adem.');
  });

  it('has a sentence for every cause, lesson and reward, without holes', () => {
    const without = { won: false, reached: 0.5, reserveLeft: 0, lastPhase: 3 };
    const causes: Cause[] = [
      { cause: 'partTired', part: 'cook', fatigue: 0.7 }, { cause: 'tooLittleMade', makers: [] }, { cause: 'tooLittleMade', makers: [{ part: 'diesel', worked: 0.3 }] },
      { cause: 'tooLittleMade', makers: [{ part: 'diesel', worked: 1 }] }, { cause: 'tooLittleMade', makers: [{ part: 'diesel', worked: 1 }, { part: 'vibora', worked: 0.9 }] },
      ...(Object.keys(texts.links) as LinkId[]).flatMap((link) => [true, false].map((elsewhere): Cause => ({ cause: 'link', giver: 'smith', receiver: 'cook', link, elsewhere }))),
      { cause: 'order', order: 1 }, ...([[], ['room'], ['calmer']] as const).map((helps): Cause => ({ cause: 'stockFull', lostInPhase: 1, helps })),
      { cause: 'effect', source: { from: 'item', id: 'last-banana', carrier: 'cook' } }, { cause: 'effect', source: { from: 'item', id: 'moment-1', carrier: 'self' } },
      ...rules.map((rule): Cause => ({ cause: 'trait', rule })),
    ];
    const said = causes.flatMap((why) => {
      const main = { phase: 2, force: 'focus' as const, why, without };
      return [texts.finding(main), texts.lesson({ lesson: 'question', about: main }),
        ...[true, false].map((won) => texts.mainSentence({ main, others: [], lesson: { lesson: 'question', about: main } }, won))];
    });
    const rewards: EarnedReward[] = [
      { why: { for: 'start' }, what: [{ reward: 'points', count: 30, color: 'plain' }] },
      { why: { for: 'day' }, what: [{ reward: 'points', count: 1, color: 'swimming' }] },
      { why: { for: 'milestone', challenge: 'the-wall', share: 0.5 }, what: [{ reward: 'points', count: 1, color: 'plain' }] },
      { why: { for: 'win', challenge: 'the-wall' }, what: [{ reward: 'item', item: 'loose-brick' }, { reward: 'dust', count: 4 }, { reward: 'bossStars', boss: 'the-wall' }] },
      { why: { for: 'combination', challenge: 'the-wall', hardenings: ['headwind', 'heat'] }, what: [{ reward: 'dust', count: 30 }] },
    ];
    said.push(...rewards.map(texts.reward), ...(['order', 'part'] as const).map((angle) => texts.lesson({ lesson: 'angle', angle })),
      texts.whyWorse({ worse: 'rests', part: 'smith' }), texts.whyWorse({ worse: 'tires', part: 'cook' }), texts.whyWorse({ worse: 'short', force: 'breath' }), texts.whyWorse({ worse: 'lost', force: 'tempo' }));
    for (const sentence of said) {
      expect(sentence, sentence).toMatch(/^[A-Z].*[.?]$/);
      expect(sentence, sentence).not.toMatch(/undefined|NaN|\bnull\b/);
    }
    expect(texts.reward(rewards[1]!)).toBe('Voor vandaag: een blauw punt.');
    expect(texts.reward(rewards[2]!)).toBe('De helft van de Muur: een punt.');
    expect(texts.reward(rewards[3]!)).toBe('De Muur verslagen: de Losse Steen, 4 sterrenstof en nieuwe sterren aan je hemel.');
  });
});

describe('the opening', () => {
  it('is narrowly lost, and won when the two change places', () => {
    const [a, b, c, d] = opening.row;
    const run = (row: typeof opening.row) => engine.run({ loadout: { parts: row, effects: [], orders: [] }, challenge: opening.challenge });
    const lost = run([a, b, c, d]);
    expect(lost.won).toBe(false);
    expect(lost.reached).toBeGreaterThanOrEqual(0.9);
    expect(run([b, a, c, d]).won).toBe(true);
  });
});

describe('the starter builds', () => {
  it('use thirty points on one connected piece of sky', () => {
    const graph = createGraph(sky);
    for (const { id, build } of starters) {
      const lit = new Set(Object.keys(build.stars));
      expect(lit.size, id).toBe(30);
      expect(graph.connected(lit).size, id).toBe(30);
      expect(new Set(build.parts).size, id).toBe(4);
    }
  });

  it('reach a quarter of the first boss and leave something to find', () => {
    for (const { id, build } of starters) {
      const result = engine.run({ loadout: engine.resolveBuild(build, catalog, { items: [], moments: [] }), challenge: bosses[0]! });
      expect(result.reached, id).toBeGreaterThan(0.3);
      expect(result.reached, id).toBeLessThan(0.75);
    }
  });
});

describe('the first boss', () => {
  it('is not beaten by changing one thing in a starter build', () => {
    const graph = createGraph(sky);
    const goals = sky.stars.filter((star) => star.kind === 'big' || star.kind === 'duo').map((star) => star.id);
    /** What someone has after the first quarter, the half and a challenge or two. */
    const points = 34;
    for (const { id, build } of starters) {
      const wins = (change: Partial<typeof build>): boolean =>
        engine.run({ loadout: engine.resolveBuild({ ...build, ...change }, catalog, { items: [], moments: [] }), challenge: bosses[0]! }).won;
      for (let a = 0; a < 4; a++) for (const other of PART_IDS) {
        const row = [...build.parts];
        const b = row.indexOf(other);
        if (b >= 0) row[b] = row[a]!;
        row[a] = other;
        expect(wins({ parts: row as unknown as typeof build.parts }), `${id}: ${row.join()}`).toBe(false);
      }
      const stars = Object.keys(build.stars);
      for (const back of [undefined, ...stars]) {
        const lit = new Set(stars);
        if (back) for (const star of [...graph.stranded(lit, back), back]) lit.delete(star);
        for (const goal of goals) {
          const route = graph.route(lit, goal);
          if (route.length === 0 || lit.size + route.length > points) continue;
          const changed = Object.fromEntries([...lit, ...route].map((star) => [star, 'plain' as const]));
          expect(wins({ stars: changed }), `${id}: ${back} voor ${goal}`).toBe(false);
        }
      }
    }
  }, 30_000);
});

describe('the items', () => {
  it('are 24, and each can be earned exactly once', () => {
    expect(items).toHaveLength(24);
    const from = [...Object.values(ITEM_OF_CHALLENGE), ...Object.values(ITEM_OF_HARDENING), ...items.filter((item) => item.fromBoss).map((item) => item.id)];
    expect(from.sort()).toEqual(ids(items));
    expect(keys(ITEM_OF_CHALLENGE)).toEqual(ids(ordinary));
    expect(keys(ITEM_OF_HARDENING)).toEqual(ids(bosses.flatMap((boss) => boss.hardenings)));
    expect(items.flatMap((item) => item.fromBoss ?? []).sort()).toEqual(ids(bosses));
  });

  it('do something on their own, and so does every choice', () => {
    const rows = [['smith', 'vibora', 'diesel', 'swimmer'], ['smith', 'cook', 'vibora', 'sleeper'], ['diesel', 'swimmer', 'smith', 'cook'], ['vibora', 'smith', 'sleeper', 'swimmer']] as const;
    const challenges = [...bosses, ...ordinary].flatMap((challenge) => [0.35, 0.6, 0.85].map((share) => ({ ...challenge, scale: challenge.scale * share })));
    type Upgrade = { level: 1 | 5; choices: { 3?: 0 | 1; 5?: 0 | 1 } };
    const cases = rows.flatMap((row) => challenges.map((challenge) => ({ row, challenge })));
    const run = (item: typeof items[number], { row, challenge }: typeof cases[number], carrier: typeof PART_IDS[number] | 'self', upgrade?: Upgrade): string =>
      JSON.stringify(engine.run({
        challenge,
        loadout: engine.resolveBuild({
          stars: {}, parts: row, orders: [], partItems: carrier === 'self' ? {} : { [carrier]: item.id }, ...(carrier === 'self' ? { selfItem: item.id } : {}),
        }, catalog, { items: upgrade ? [{ item: item.id, ...upgrade }] : [], moments: [] }),
      }));
    const differs = (item: typeof items[number], one: Upgrade | undefined, other: Upgrade): boolean =>
      cases.some((where) => (item.slot === 'self' ? ['self' as const] : where.row).some((carrier) =>
        run(item, where, carrier, one) !== run(item, where, carrier, other)));
    const full: Upgrade = { level: 5, choices: {} };
    for (const item of items) {
      expect(differs(item, undefined, { level: 1, choices: {} }), item.id).toBe(true);
      expect(differs(item, { level: 1, choices: {} }, full), item.id).toBe(true);
      for (const at of [3, 5] as const) for (const pick of [0, 1] as const) {
        expect(differs(item, full, { level: 5, choices: { [at]: pick } }), `${item.id} ${at}/${pick}`).toBe(true);
      }
    }
  });
});

describe('the challenges', () => {
  it('are eight and only data', () => {
    expect(ordinary).toHaveLength(8);
    expect(JSON.parse(JSON.stringify(ordinary))).toEqual(ordinary);
  });

  it('never ask for a part that does not exist', () => {
    for (const { traits } of dailyTemplates) for (const one of traits) if (one.trait === 'partOut') expect(PART_IDS).toContain(one.params.part);
  });
});
